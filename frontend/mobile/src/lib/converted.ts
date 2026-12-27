import type { Currency, Settings, Transaction, TransactionFilter } from '@moneytracker/core';
import { api } from './api.ts';

export type Money = { value: number; currency: string };

/** What transactions are worth in another currency, by id. Only to show, never to edit. */
export type Converted = { amounts: ReadonlyMap<number, Money>; ratesValid: boolean };

/**
 * rows: newest first, as loaded with the filter. Asks for all their days, because the
 * backend's pages can't be matched: it gives a day's transactions no fixed order.
 */
export async function convertRows(
	rows: Transaction[],
	filter: TransactionFilter,
	currency: string | undefined
): Promise<Converted> {
	const newest = rows[0];
	const oldest = rows.at(-1);
	if (!currency || !newest || !oldest) return { amounts: new Map(), ratesValid: true };
	const { values, isValid } = await api.listConvertedValues(currency, {
		...filter,
		begin: oldest.tr_date,
		end: newest.tr_date
	});
	return {
		amounts: new Map(values.map(({ id, value }) => [id, { value, currency }])),
		ratesValid: isValid
	};
}

/** The currencies to choose from. The default one is there even if it was removed. */
export function currencyCodes(currencies: Currency[], settings: Settings): string[] {
	return [...new Set([settings.default_currency.value, ...currencies.map(({ code }) => code)])];
}
