"""Fill the DEVELOPMENT backend with demo data. Run once on an empty database."""

import random
import sys
import time
from datetime import date, timedelta

import requests

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8000"
USER = {"username": "demo", "password": "demo-pass"}
EXPENSES = {
    "Food": {"Supermarket": (15, 90), "Restaurant": (12, 60), "Bar": (1, 8)},
    "Transport": {"Fuel": (30, 70), "Train": (5, 45)},
    "Home": {"Rent": (650, 650), "Bills": (40, 140)},
    "Leisure": {"Cinema": (8, 12), "Books": (9, 30)},
    "Health": {None: (10, 80)},
}


def check(response):
    response.raise_for_status()
    return response


check(requests.post(f"{BASE}/users/", json=USER, timeout=30))
token = check(requests.post(f"{BASE}/token", data=USER, timeout=30)).json()["access_token"]
http = requests.Session()
http.headers["Authorization"] = f"Bearer {token}"

# On its first start, the backend has no currencies until it has downloaded the exchange rates.
print("Waiting for the exchange rates...")
for _ in range(120):
    if check(http.get(f"{BASE}/settings/currencies/available/", timeout=30)).json():
        break
    time.sleep(1)
else:
    sys.exit("No exchange rates: is there an internet connection?")

for code in ("EUR", "USD"):
    check(http.post(f"{BASE}/settings/currencies/", json=code, timeout=30))

today = date.today()
rng = random.Random(1)
transactions = []

for year in (today.year - 1, today.year):
    rows = [("income", "Salary", None), ("income", "Gifts", None)]
    rows += [("expense", p, None) for p in EXPENSES]
    rows += [("expense", p, s) for p, subs in EXPENSES.items() for s in subs if s]
    body = [
        {"year": year, "category_type": t, "primary": p, "secondary": s} for t, p, s in rows
    ]
    check(http.post(f"{BASE}/categories/", json=body, timeout=30))


def add(day, tr_type, primary, secondary, value, currency="EUR"):
    transactions.append(
        {
            "tr_date": day.isoformat(),
            "tr_type": tr_type,
            "primary": primary,
            "secondary": secondary,
            "name": secondary or primary,
            "value": value,
            "currency": currency,
            "description": "",
        }
    )


day = date(today.year - 1, 1, 1)
while day <= today:
    if day.day == 1:
        add(day, "expense", "Home", "Rent", 650)
    if day.day == 27:
        add(day, "income", "Salary", None, 1900)
    if rng.random() < 0.55:
        primary = rng.choice([p for p in EXPENSES if p != "Home"])
        secondary = rng.choice(list(EXPENSES[primary]))
        low, high = EXPENSES[primary][secondary]
        currency = "USD" if rng.random() < 0.05 else "EUR"
        add(day, "expense", primary, secondary, round(rng.uniform(low, high), 2), currency)
    day += timedelta(days=1)

check(http.post(f"{BASE}/transactions/", json=transactions, timeout=120))
print(f"Created user 'demo' with {len(transactions)} transactions")
