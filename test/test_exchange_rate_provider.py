from datetime import date, timedelta

import pytest

from moneytracker.core.domain.exchange_rate import ExchangeRate
from moneytracker.core.exceptions import ExchangeRateApiError
from moneytracker.infrastructure.exchange_rate_provider.exchange_rate import ExchangeRateProvider
from test.util_test import UtilTest


def test_get_exchange_rate_provider():
    currencies = UtilTest.currencies
    base_currency = ExchangeRateProvider().base_currency

    date_list = [date(2033, 1, 1), date(2044, 1, 1)]

    exc_list_get, exc_dict_get = ExchangeRateProvider().get_exchange_rate(date_list, base_currency)

    exc_dict = {}
    exc_dict["from_currency"] = base_currency

    assert exc_list_get == []
    assert exc_dict_get == exc_dict

    exc_list_get, exc_get = ExchangeRateProvider().get_exchange_rate(date_list, currencies)

    exc_dict = {}
    exc_dict["from_currency"] = base_currency
    for exc_date in date_list:
        key = exc_date.isoformat()

        exc_dict[key] = sorted(currencies)
        exc_dict[key].remove(base_currency)

    for key in exc_get.keys():
        if isinstance(exc_get[key], list):
            # otherwise the from_currency value will be transformed into a list
            exc_get[key] = sorted(exc_get[key])

    assert exc_list_get == []
    assert exc_dict == exc_get

    exc_list = [
        ExchangeRate(
            from_currency=base_currency,
            to_currency="USD",
            rate=1.0395,
            rate_date=date(2024, 12, 25),
            is_updated=True,
        ),
        ExchangeRate(
            from_currency=base_currency,
            to_currency="JPY",
            rate=163.25,
            rate_date=date(2024, 12, 25),
            is_updated=True,
        ),
        ExchangeRate(
            from_currency=base_currency,
            to_currency="USD",
            rate=1.0395,
            rate_date=date(2024, 12, 26),
            is_updated=True,
        ),
        ExchangeRate(
            from_currency=base_currency,
            to_currency="JPY",
            rate=163.25,
            rate_date=date(2024, 12, 26),
            is_updated=True,
        ),
    ]

    date_list = [rate.rate_date for rate in exc_list]
    currencies = ["JPY", "USD"]

    exc_date = date(2099, 3, 2)
    date_list.append(exc_date)
    key = exc_date.isoformat()

    exc_get, exc_get_dict = ExchangeRateProvider().get_exchange_rate(date_list, currencies)
    compare_exc(exc_list, exc_get)
    assert exc_get_dict == {"from_currency": "EUR", key: currencies}

    exc_list = [
        ExchangeRate(
            from_currency=base_currency,
            to_currency="CHF",
            rate=1.0562,
            rate_date=date(2021, 11, 1),
            is_updated=True,
        ),
    ]

    date_list = [rate.rate_date for rate in exc_list]
    currencies = [rate.to_currency for rate in exc_list]

    exc_get, exc_get_dict = ExchangeRateProvider().get_exchange_rate(date_list, currencies)
    compare_exc(exc_list, exc_get)
    assert exc_get_dict == {"from_currency": "EUR"}

    first_date = ExchangeRateProvider().minimum_available_date
    end_date = ExchangeRateProvider().maximum_available_date

    first_date = date(2000, 1, 1)
    exc_date = first_date
    date_list = []
    while exc_date <= end_date:
        date_list.append(exc_date)

        exc_date += timedelta(days=1)

    currencies = ExchangeRateProvider().available_currencies
    exc_get, exc_get_dict = ExchangeRateProvider().get_exchange_rate(date_list, currencies)

    try:
        currencies = "HRK"  # not used from 2022-12-31
        date_list = date(2025, 1, 1)
        exc_get, exc_get_dict = ExchangeRateProvider().get_exchange_rate(date_list, currencies)

    except ExchangeRateApiError:
        pytest.raises(ExchangeRateApiError, match="Empty Response.content")

    currencies = ["HRK", "USD"]  # HRK not used from 2022-12-31
    date_list = [date(2022, 12, 10), date(2023, 2, 1)]
    exc_get, exc_get_dict = ExchangeRateProvider().get_exchange_rate(date_list, currencies)
    assert exc_get_dict == {"from_currency": "EUR", date_list[1].isoformat(): ["HRK"]}

    try:
        currencies = ["BGN"]  # not available from 2000-07-19
        date_list = [date(2000, 1, 2)]
        exc_get, exc_get_dict = ExchangeRateProvider().get_exchange_rate(date_list, currencies)
    except ExchangeRateApiError:
        pytest.raises(ExchangeRateApiError, match="Empty Response.content")

    # This test is not valid since the minimum date is moved from 2000-01-01 to 2001-01-01
    # currencies = ["BGN", "USD"]  # BGN not available from 2000-07-19
    # date_list = [date(2000, 7, 15), date(2000, 7, 21)]
    # exc_get, exc_get_dict = ExchangeRateProvider().get_exchange_rate(date_list, currencies)
    # assert exc_get_dict == {"from_currency": "EUR", date_list[0].isoformat(): ["BGN"]}


def test_get_deprecated_curr():
    provider = ExchangeRateProvider()
    base_currency = provider.base_currency

    # Empty list or base currency only
    assert provider.get_deprecated_curr([]) == []
    assert provider.get_deprecated_curr([base_currency]) == []

    # Active currencies only (including ISK, which had a historical gap 2008-2018 and resumed)
    assert provider.get_deprecated_curr(["USD", "GBP", "JPY", "ISK"]) == []

    # Single deprecated currency alone (previously returned empty 200)
    assert provider.get_deprecated_curr(["BGN"]) == [
        {"code": "BGN", "deprecation_date": date(2026, 1, 1)},
    ]

    # Duplicates and base currency mixed in
    assert provider.get_deprecated_curr(["USD", "USD", base_currency, "BGN", "BGN"]) == [
        {"code": "BGN", "deprecation_date": date(2026, 1, 1)},
    ]

    # Multiple deprecated currencies + unknown code
    result = provider.get_deprecated_curr(["USD", "BGN", "HRK", "LTL", "LVL", "FAKE"])
    assert result == [
        {"code": "BGN", "deprecation_date": date(2026, 1, 1)},
        {"code": "FAKE", "deprecation_date": None},
        {"code": "HRK", "deprecation_date": date(2022, 12, 31)},
        {"code": "LTL", "deprecation_date": date(2015, 1, 1)},
        {"code": "LVL", "deprecation_date": date(2014, 1, 1)},
    ]

    # Historical end_date: BGN was still active on 2025-06-01
    result = provider.get_deprecated_curr(
        ["USD", "BGN", "HRK", "LTL", "LVL"],
        end_date=date(2025, 6, 1),
    )
    assert result == [
        {"code": "HRK", "deprecation_date": date(2022, 12, 31)},
        {"code": "LTL", "deprecation_date": date(2015, 1, 1)},
        {"code": "LVL", "deprecation_date": date(2014, 1, 1)},
    ]

    # Historical end_date during ISK suspension (2008-12-03 was last rate before 2018)
    result = provider.get_deprecated_curr(["ISK", "USD"], end_date=date(2012, 6, 1))
    assert result == [
        {"code": "ISK", "deprecation_date": date(2008, 12, 4)},
    ]

    # Pre-euro end_date has no data at all -> raises ExchangeRateApiError
    with pytest.raises(ExchangeRateApiError, match="Empty Response.content"):
        provider.get_deprecated_curr(["USD"], end_date=date(1990, 1, 1))


# Utils


def exc_sort_key(exc: ExchangeRate) -> tuple:
    """Keys used in the function sorted."""
    return (
        exc.from_currency,
        exc.to_currency,
        exc.rate,
        exc.rate_date,
    )


def compare_exc(exc_list, exc_get):
    exc_list = sorted(exc_list, key=exc_sort_key)
    exc_get = sorted(exc_get, key=exc_sort_key)

    assert exc_list == exc_get
