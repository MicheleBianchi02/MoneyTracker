import type { Transaction, TransactionType } from './api/types.ts';
import type { Month } from './dates.ts';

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

export type TransactionMonth = Month & { transactions: Transaction[] };

/** Splits rows that are already in order into months. */
export function groupByMonth(rows: Transaction[]): TransactionMonth[] {
	const months: TransactionMonth[] = [];
	for (const row of rows) {
		const [year = 0, month = 0] = row.tr_date.split('-').map(Number);
		const last = months.at(-1);
		if (last?.year === year && last.month === month) last.transactions.push(row);
		else months.push({ year, month, transactions: [row] });
	}
	return months;
}

/** Without accents or capitals, so that "caffe" finds "Caffè". */
const simplify = (text: string) =>
	text
		.normalize('NFD')
		.replace(/\p{Diacritic}/gu, '')
		.toLowerCase();

/** True if every word of the search is somewhere in the name or in the notes. */
export function matchesSearch({ name, description }: Transaction, search: string): boolean {
	const text = simplify(`${name}\n${description}`);
	return simplify(search)
		.split(/\s+/)
		.every((word) => text.includes(word));
}

/** What each transaction is worth in one currency, by id. */
export type Amounts = ReadonlyMap<number, number>;

/** Income and expenses of some rows, in the currency of amounts. Null if one is missing. */
export function totalsOf(
	rows: Transaction[],
	amounts: Amounts
): Record<TransactionType, number> | null {
	const totals = { income: 0, expense: 0 };
	for (const { id, tr_type } of rows) {
		const amount = amounts.get(id);
		if (amount === undefined) return null;
		totals[tr_type] += amount;
	}
	return totals;
}

export type SortKey = 'date' | 'name' | 'primary' | 'secondary' | 'description' | 'amount';
export type SortOrder = { key: SortKey; descending: boolean };

/**
 * A sorted copy. Expenses count as negative amounts. Empty texts always come last, and
 * equal rows stay newest first.
 */
export function sortTransactions(
	rows: Transaction[],
	{ key, descending }: SortOrder,
	amounts: Amounts
): Transaction[] {
	const direction = descending ? -1 : 1;
	const amount = ({ id, tr_type, value }: Transaction) =>
		(amounts.get(id) ?? value) * (tr_type === 'income' ? 1 : -1);

	function compare(a: Transaction, b: Transaction): number {
		if (key === 'amount') return direction * (amount(a) - amount(b));
		if (key === 'date') return direction * a.tr_date.localeCompare(b.tr_date);
		const [first, second] = [a[key] ?? '', b[key] ?? ''];
		if (!first || !second) return Number(!first) - Number(!second);
		return direction * first.localeCompare(second);
	}
	return rows.toSorted((a, b) => compare(a, b) || newestFirst(a, b));
}
