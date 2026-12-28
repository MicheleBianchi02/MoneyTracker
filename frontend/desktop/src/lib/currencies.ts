import type { Currency, Settings } from '@moneytracker/core';

/**
 * The currencies to choose from, the main one first. Only that one for a user who turned
 * the other currencies off.
 */
export function currencyCodes(currencies: Currency[], settings: Settings): string[] {
	if (!settings.multi_currency_active.value) return [settings.default_currency.value];
	return [...new Set([settings.default_currency.value, ...currencies.map(({ code }) => code)])];
}

/** The currency of an address, if the user has it. The main one is never written there. */
export function chosenCurrency(codes: string[], params: URLSearchParams): string | undefined {
	const wanted = params.get('currency');
	return codes.slice(1).find((code) => code === wanted);
}
