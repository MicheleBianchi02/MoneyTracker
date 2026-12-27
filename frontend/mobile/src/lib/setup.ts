import type { Currency, Settings } from '@moneytracker/core';

/** False for a new account: its main currency is EUR, but it is not in its list yet. */
export const hasMainCurrency = (currencies: Currency[], settings: Settings) =>
	currencies.some(({ code }) => code === settings.default_currency.value);
