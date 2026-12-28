import { listFilterQuery, parseListFilter } from '@moneytracker/core';
import { api } from '#lib/api.ts';
import { currencyCodes } from '#lib/currencies.ts';
import { loadFirstRows, thisYear } from '#lib/transaction-years.ts';
import type { PageLoad } from './$types';

/** The oldest year on screen for a filter, so that a refresh doesn't take it away. */
const shown: { query?: string; year: number } = { year: 0 };

export const load: PageLoad = async ({ depends, parent, url }) => {
	depends('app:transactions');
	const filter = parseListFilter(url.searchParams);
	const { currencies, settings } = await parent();
	const codes = settings.multi_currency_active.value ? currencyCodes(currencies, settings) : [];
	if (filter.currency && !codes.includes(filter.currency)) delete filter.currency;
	const currency = filter.currency ?? settings.default_currency.value;

	const query = listFilterQuery(filter);
	if (shown.query !== query) Object.assign(shown, { query, year: thisYear() });

	const list = loadFirstRows(filter, currency, shown.year).then(async (first) => {
		// Without the converted amounts, the list would first show the wrong currency.
		if (filter.currency) await first.converted;
		return { first, filter, currency };
	});
	list.catch(() => {}); // the page shows the error itself

	const allCategories = api.listCategories();
	allCategories.catch(() => {}); // only for the filters

	return {
		filter,
		codes,
		list,
		allCategories,
		remember: (year: number) => (shown.year = Math.min(shown.year, year))
	};
};
