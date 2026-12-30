"""Fill a backend with demo data since 2010, for the user `demo`.

    seed-demo.py                           the development backend, on port 8000
    seed-demo.py https://server.example    any other one, at the address of its app

The user is created if it does not exist. The script can run again at any time: it
adds only what is missing, up to today, and never changes or deletes what is already
there.
"""

import random
import sys
import time
from datetime import date, timedelta

import requests

BASE = sys.argv[1].rstrip("/") if len(sys.argv) > 1 else "http://127.0.0.1:8000"
USER = {"username": "demo", "password": "demo-pass"}
FIRST_YEAR = 2010
PRICE_GROWTH = 1.03  # a year, for prices and salary: today's values are the ones below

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
DOLLAR_MONTHS = range(6, 12)  # the other months have holidays without an exchange rate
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


def fixed_transactions(day, level, rng):
    """Rent, bills, salary and gifts. `level` is the price level of the year: 1 is today's."""
    if day.day == 1:
        yield transaction(day, "expense", "Home", "Rent", round(650 * level, -1))
    if day.day == 10:
        heating = 50 if day.month in (12, 1, 2) else 0
        yield transaction(day, "expense", "Home", "Bills", (rng.uniform(40, 90) + heating) * level)
    if day.day == 27:
        yield transaction(day, "income", "Salary", None, round(1900 * level, -1))
    if (day.month, day.day) in ((6, 13), (12, 25)):
        yield transaction(day, "income", "Gifts", None, rng.randrange(50, 301, 10))


def purchases(day, level, rng):
    for primary, secondary, frequency, low, high in PURCHASES:
        if day.month in HOLIDAY_MONTHS and secondary in ("Restaurant", "Train", "Cinema", "Books"):
            frequency *= 2
        if rng.random() < frequency:
            value = rng.uniform(low, high) * level
            in_dollars = rng.random() < 0.1 and day.month in DOLLAR_MONTHS
            currency = "USD" if in_dollars else "EUR"
            yield transaction(day, "expense", primary, secondary, value, currency)


# Where the server also gives the app, the backend is under /api.
if not requests.get(f"{BASE}/openapi.json", timeout=30).ok:
    BASE += "/api"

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

for year in range(FIRST_YEAR, today.year + 1):
    level = PRICE_GROWTH ** (year - today.year)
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
        for tr in fixed_transactions(day, level, rng):
            if (tr["tr_date"], tr["name"]) not in present:
                new.append(tr)
        if day.isoformat() not in busy_days:
            new += purchases(day, level, rng)
        day += timedelta(days=1)

    # The backend also downloads the exchange rates of the year, so this can be slow.
    if new:
        check(http.post(f"{BASE}/transactions/", json=new, timeout=300))
    total += len(new)
    print(f"{year}: {len(new)} transactions added", flush=True)

    # Only June is checked: a few holidays of the other months never have a rate.
    if year < today.year:
        params = {"begin_date": f"{year}-06-02", "end_date": f"{year}-06-30"}
        params |= {"to_currency": "USD", "tr_type": "expense"}
        summary = check(http.get(f"{BASE}/transactions/summary/", params=params, timeout=60))
        if not summary.json()["is_valid"]:
            print("  Its exchange rates could not be downloaded: restart the backend to try again")

print(f"Added {total} transactions to the user 'demo'")
