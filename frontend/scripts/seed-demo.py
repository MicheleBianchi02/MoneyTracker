"""Fill the DEVELOPMENT backend with demo data, for the user `demo`.

It can run again at any time: it adds only what is missing, up to today, and never
changes or deletes what is already there.
"""

import random
import sys
import time
from datetime import date, timedelta

import requests

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8000"
USER = {"username": "demo", "password": "demo-pass"}
YEARS = 6  # the current year included

# primary, secondary, times a day on average, lowest and highest price
PURCHASES = [
    ("Food", "Supermarket", 0.25, 12, 70),
    ("Food", "Restaurant", 0.12, 12, 45),
    ("Food", "Bar", 0.70, 1, 8),
    ("Transport", "Fuel", 0.06, 30, 70),
    ("Transport", "Train", 0.12, 3, 25),
    ("Leisure", "Cinema", 0.06, 8, 12),
    ("Leisure", "Books", 0.05, 9, 30),
    ("Health", None, 0.04, 10, 80),
]
HOLIDAY_MONTHS = (8, 12)  # more restaurants, trains and leisure
FIXED = ("Rent", "Bills", "Salary", "Gifts")  # on given days, see fixed_transactions

CATEGORIES = [("income", "Salary", None), ("income", "Gifts", None)]
CATEGORIES += [("expense", p, None) for p in ("Food", "Transport", "Home", "Leisure", "Health")]
CATEGORIES += [("expense", "Home", "Rent"), ("expense", "Home", "Bills")]
CATEGORIES += [("expense", p, s) for p, s, *_ in PURCHASES if s]


def check(response):
    response.raise_for_status()
    return response


def transaction(day, tr_type, primary, secondary, value, currency="EUR"):
    return {
        "tr_date": day.isoformat(),
        "tr_type": tr_type,
        "primary": primary,
        "secondary": secondary,
        "name": secondary or primary,
        "value": round(value, 2),
        "currency": currency,
        "description": "",
    }


def fixed_transactions(day, age, rng):
    """Rent, bills, salary and gifts. `age` is how many years ago the day's year was."""
    if day.day == 1:
        yield transaction(day, "expense", "Home", "Rent", 650 - 25 * age)
    if day.day == 10:
        heating = 50 if day.month in (12, 1, 2) else 0
        yield transaction(day, "expense", "Home", "Bills", rng.uniform(40, 90) + heating)
    if day.day == 27:
        yield transaction(day, "income", "Salary", None, 1900 - 70 * age)
    if (day.month, day.day) in ((6, 13), (12, 25)):
        yield transaction(day, "income", "Gifts", None, rng.randrange(50, 301, 10))


def purchases(day, age, rng):
    for primary, secondary, frequency, low, high in PURCHASES:
        if day.month in HOLIDAY_MONTHS and secondary in ("Restaurant", "Train", "Cinema", "Books"):
            frequency *= 2
        if rng.random() < frequency:
            value = rng.uniform(low, high) * 0.97**age
            currency = "USD" if rng.random() < 0.05 else "EUR"
            yield transaction(day, "expense", primary, secondary, value, currency)


login = requests.post(f"{BASE}/token", data=USER, timeout=30)
if not login.ok:
    check(requests.post(f"{BASE}/users/", json=USER, timeout=30))
    login = check(requests.post(f"{BASE}/token", data=USER, timeout=30))
http = requests.Session()
http.headers["Authorization"] = f"Bearer {login.json()['access_token']}"

# On its first start, the backend has no currencies until it has downloaded the exchange rates.
print("Waiting for the exchange rates...")
for _ in range(120):
    if check(http.get(f"{BASE}/settings/currencies/available/", timeout=30)).json():
        break
    time.sleep(1)
else:
    sys.exit("No exchange rates: is there an internet connection?")

user_currencies = check(http.get(f"{BASE}/settings/currencies/", timeout=30)).json()
for code in {"EUR", "USD"} - {currency["code"] for currency in user_currencies}:
    check(http.post(f"{BASE}/settings/currencies/", json=code, timeout=30))

today = date.today()
total = 0

for year in range(today.year - YEARS + 1, today.year + 1):
    params = {"year": year}
    present = check(http.get(f"{BASE}/categories/", params=params, timeout=30)).json()
    present = {(c["category_type"], c["primary"], c["secondary"]) for c in present}
    missing = [
        {"year": year, "category_type": t, "primary": p, "secondary": s}
        for t, p, s in CATEGORIES
        if (t, p, s) not in present
    ]
    if missing:
        check(http.post(f"{BASE}/categories/", json=missing, timeout=30))

    params = {"begin_date": f"{year}-01-01", "end_date": f"{year}-12-31"}
    present = check(http.get(f"{BASE}/transactions/", params=params, timeout=60)).json()
    present = {(t["tr_date"], t["name"]) for t in present["transactions"]}
    # Purchases go only to days without any, so a second run doesn't repeat them.
    busy_days = {day for day, name in present if name not in FIXED}

    new = []
    day = date(year, 1, 1)
    while day <= min(today, date(year, 12, 31)):
        # Each day has its own seed: it gets the same purchases whenever the script runs.
        rng = random.Random(day.toordinal())
        age = today.year - year
        for tr in fixed_transactions(day, age, rng):
            if (tr["tr_date"], tr["name"]) not in present:
                new.append(tr)
        if day.isoformat() not in busy_days:
            new += purchases(day, age, rng)
        day += timedelta(days=1)

    # The backend also downloads the exchange rates of the year, so this can be slow.
    if new:
        check(http.post(f"{BASE}/transactions/", json=new, timeout=300))
    total += len(new)
    print(f"{year}: {len(new)} transactions added")

    # The last days of the current year never have a rate yet, so that year isn't checked.
    if year < today.year:
        params |= {"to_currency": "USD", "tr_type": "expense"}
        summary = check(http.get(f"{BASE}/transactions/summary/", params=params, timeout=60))
        if not summary.json()["is_valid"]:
            print("  Its exchange rates could not be downloaded: restart the backend to try again")

print(f"Added {total} transactions to the user 'demo'")
