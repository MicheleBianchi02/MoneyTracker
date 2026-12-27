import {
	matchesSearch,
	mergeTransactions,
	parseListFilter,
	periodRange,
	type TransactionFilter
} from '@moneytracker/core';
import { api } from '#lib/api.ts';
import { listMemory } from '#lib/list-memory.ts';
import type { PageLoad } from './$types';

const PAGE_SIZE = 50;

export const load: PageLoad = async ({ depends, url }) => {
	depends('app:transactions');
	const listFilter = parseListFilter(url.searchParams);
	const { type, primary, secondary } = listFilter;
	const filter: TransactionFilter = { ...periodRange(listFilter.period), type, primary, secondary };
	const search = listFilter.search.trim();

	const comingBack = listMemory.count > 0;
	// The backend finds only names that start with a text, so the search is done here, on
	// everything the other filters let through.
	const limit = search ? undefined : Math.max(PAGE_SIZE, listMemory.count);
	listMemory.count = 0;

	const first = api
		.listTransactions({ ...filter, order: 'date', orderDir: 'DESC', limit })
		.then((rows) => ({
			rows: mergeTransactions([], search ? rows.filter((row) => matchesSearch(row, search)) : rows),
			complete: limit === undefined || rows.length < limit
		}));
	first.catch(() => {}); // the page shows the error itself

	const page = { pageSize: PAGE_SIZE, listFilter, filter };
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
