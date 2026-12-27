import {
	matchesSearch,
	mergeTransactions,
	parseListFilter,
	periodRange,
	type TransactionFilter
} from '@moneytracker/core';
import { api } from '#lib/api.ts';
import { convertRows, currencyCodes } from '#lib/converted.ts';
import { listMemory } from '#lib/list-memory.ts';
import type { PageLoad } from './$types';

const PAGE_SIZE = 50;

export const load: PageLoad = async ({ depends, parent, url }) => {
	depends('app:transactions');
	const listFilter = parseListFilter(url.searchParams);
	const { currencies, settings } = await parent();
	const codes = settings.multi_currency_active.value ? currencyCodes(currencies, settings) : [];
	if (listFilter.currency && !codes.includes(listFilter.currency)) delete listFilter.currency;
	const { type, primary, secondary } = listFilter;
	const filter: TransactionFilter = { ...periodRange(listFilter.period), type, primary, secondary };
	const search = listFilter.search.trim();

	const comingBack = listMemory.count > 0;
	// The backend finds only names that start with a text, so the search is done here, on
	// everything the other filters let through.
	const limit = search ? undefined : Math.max(PAGE_SIZE, listMemory.count);
	listMemory.count = 0;

	async function loadFirst() {
		const loaded = await api.listTransactions({
			...filter,
			order: 'date',
			orderDir: 'DESC',
			limit
		});
		const found = search ? loaded.filter((row) => matchesSearch(row, search)) : loaded;
		const rows = mergeTransactions([], found);
		const converted = await convertRows(rows, filter, listFilter.currency);
		return { rows, converted, complete: limit === undefined || loaded.length < limit };
	}
	const first = loadFirst();
	first.catch(() => {}); // the page shows the error itself

	const page = { pageSize: PAGE_SIZE, listFilter, filter, codes };
	// The old scroll position can be restored only if the rows are there at once. And while
	// typing a search, the old results stay until the new ones arrive.
	if (comingBack || search) {
		try {
			return { ...page, first: await first };
		} catch {
			// Falls through: same failed promise, same error on the page.
		}
	}
	return { ...page, first };
};
