import type { Transaction } from './api/types.ts';

/** Newest first. On the same day, the last one recorded comes first. */
const newestFirst = (a: Transaction, b: Transaction) =>
	b.tr_date.localeCompare(a.tr_date) || b.id - a.id;

/** Adds a page to the rows already loaded, without duplicates, newest first. */
export function mergeTransactions(rows: Transaction[], page: Transaction[]): Transaction[] {
	const byId = new Map([...rows, ...page].map((row) => [row.id, row]));
	return [...byId.values()].sort(newestFirst);
}

/**
 * What to ask for to continue after rows (newest first): everything from the oldest
 * day already loaded, with room for the rows of that day we have.
 *
 * An offset would be simpler, but the backend gives transactions of the same day no
 * fixed order, so an offset could skip one without anybody noticing.
 */
export function nextPage(
	rows: Transaction[],
	pageSize: number
): { end: string | undefined; limit: number } {
	const end = rows.at(-1)?.tr_date;
	return { end, limit: pageSize + rows.filter(({ tr_date }) => tr_date === end).length };
}

export type TransactionDay = { date: string; transactions: Transaction[] };

/** Splits rows that are already in order into days. */
export function groupByDay(rows: Transaction[]): TransactionDay[] {
	const days: TransactionDay[] = [];
	for (const row of rows) {
		const last = days.at(-1);
		if (last?.date === row.tr_date) last.transactions.push(row);
		else days.push({ date: row.tr_date, transactions: [row] });
	}
	return days;
}
