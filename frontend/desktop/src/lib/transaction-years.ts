// Loads the transaction list. Without a period, that is one year at a time.
import {
	matchesSearch,
	mergeTransactions,
	periodRange,
	toIsoDate,
	type Amounts,
	type ListFilter,
	type Transaction,
	type TransactionFilter
} from '@moneytracker/core';
import { api } from './api.ts';

export type Money = { value: number; currency: string };

/** What the rows are worth in one currency. Only to show, never to edit. */
export type Converted = { amounts: Amounts; ratesValid: boolean };

export type LoadedRows = {
	/** Newest first. */
	rows: Transaction[];
	/** The next year to load, or null when there is nothing older. */
	olderYear: number | null;
	/** Of rows. May need exchange rates, so the rows don't wait for it. */
	converted: Promise<Converted>;
};

const requestFilter = ({ type, primary, secondary }: ListFilter): TransactionFilter => ({
	type,
	primary,
	secondary
});

async function convert(
	rows: Transaction[],
	filter: TransactionFilter,
	currency: string
): Promise<Converted> {
	if (rows.every((row) => row.currency === currency)) {
		return { amounts: new Map(rows.map(({ id, value }) => [id, value])), ratesValid: true };
	}
	const { values, isValid } = await api.listConvertedValues(currency, {
		...filter,
		begin: rows.at(-1)?.tr_date,
		end: rows[0]?.tr_date
	});
	return { amounts: new Map(values.map(({ id, value }) => [id, value])), ratesValid: isValid };
}

/** The year of the newest transaction before a year. Skips years without any. */
async function findOlderYear(filter: TransactionFilter, year: number): Promise<number | null> {
	const [newest] = await api.listTransactions({
		...filter,
		end: `${year - 1}-12-31`,
		order: 'date',
		orderDir: 'DESC',
		limit: 1
	});
	return newest ? Number(newest.tr_date.slice(0, 4)) : null;
}

async function load(
	listFilter: ListFilter,
	currency: string,
	range: { begin?: string; end?: string },
	olderThan: number | null
): Promise<LoadedRows> {
	const filter = requestFilter(listFilter);
	const search = listFilter.search.trim();
	const [loaded, olderYear] = await Promise.all([
		api.listTransactions({ ...filter, ...range, order: 'date', orderDir: 'DESC' }),
		olderThan === null ? null : findOlderYear(filter, olderThan)
	]);
	const rows = mergeTransactions(
		[],
		search ? loaded.filter((row) => matchesSearch(row, search)) : loaded
	);
	const converted = convert(rows, filter, currency);
	converted.catch(() => {}); // whoever shows it handles the error
	return { rows, olderYear, converted };
}

/** True if older years follow by themselves. A search looks at everything at once. */
export const isYearByYear = ({ period, search }: ListFilter) =>
	period.kind === 'all' && search.trim() === '';

/** fromYear: the oldest year to show at once, in a list that goes year by year. */
export function loadFirstRows(filter: ListFilter, currency: string, fromYear: number) {
	if (!isYearByYear(filter)) return load(filter, currency, periodRange(filter.period), null);
	// No end, so what is planned for next year is there too.
	return load(filter, currency, { begin: `${fromYear}-01-01` }, fromYear);
}

export const loadYear = (filter: ListFilter, currency: string, year: number) =>
	load(filter, currency, { begin: `${year}-01-01`, end: `${year}-12-31` }, year);

export const thisYear = () => Number(toIsoDate(new Date()).slice(0, 4));
