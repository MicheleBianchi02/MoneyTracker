import { mergeTransactions } from '@moneytracker/core';
import { api } from '#lib/api.ts';
import { listMemory } from '#lib/list-memory.ts';
import type { PageLoad } from './$types';

const PAGE_SIZE = 50;

export const load: PageLoad = async ({ depends }) => {
	depends('app:transactions');
	const comingBack = listMemory.count > 0;
	const limit = Math.max(PAGE_SIZE, listMemory.count);
	listMemory.count = 0;

	const first = api
		.listTransactions({ order: 'date', orderDir: 'DESC', limit })
		.then((rows) => ({ rows: mergeTransactions([], rows), complete: rows.length < limit }));
	first.catch(() => {}); // the page shows the error itself

	// The old scroll position can be restored only if the rows are there at once.
	if (comingBack) {
		try {
			return { pageSize: PAGE_SIZE, first: await first };
		} catch {
			// Falls through: same failed promise, same error on the page.
		}
	}
	return { pageSize: PAGE_SIZE, first };
};
