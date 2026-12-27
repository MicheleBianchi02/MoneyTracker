// The filter of the transaction list, and how it is written in an address.
import type { CategoryRow, TransactionType } from './api/types.ts';
import {
	isIsoDate,
	monthKey,
	monthRange,
	parseMonthKey,
	yearRange,
	type DateRange,
	type Month
} from './dates.ts';

export type Period =
	| { kind: 'all' }
	| ({ kind: 'month' } & Month)
	| { kind: 'year'; year: number }
	| ({ kind: 'custom' } & DateRange);

export type ListFilter = {
	period: Period;
	type?: TransactionType;
	/** Only together with type. */
	primary?: string;
	/** Only together with primary. */
	secondary?: string;
	search: string;
	/** Shows every amount in this currency instead of its own. */
	currency?: string;
};

export function periodRange(period: Period): Partial<DateRange> {
	switch (period.kind) {
		case 'all':
			return {};
		case 'month':
			return monthRange(period.year, period.month);
		case 'year':
			return yearRange(period.year);
		case 'custom':
			return { begin: period.begin, end: period.end };
	}
}

/** "2026-12", "2026" or "2026-01-05_2026-02-10". Anything else means no limit. */
function parsePeriod(text: string): Period {
	const month = parseMonthKey(text);
	if (month) return { kind: 'month', ...month };
	if (/^\d{4}$/.test(text)) return { kind: 'year', year: Number(text) };
	const [begin = '', end = ''] = text.split('_');
	if (isIsoDate(begin) && isIsoDate(end) && begin <= end) return { kind: 'custom', begin, end };
	return { kind: 'all' };
}

function periodText(period: Period): string {
	switch (period.kind) {
		case 'all':
			return '';
		case 'month':
			return monthKey(period.year, period.month);
		case 'year':
			return String(period.year);
		case 'custom':
			return `${period.begin}_${period.end}`;
	}
}

type Params = { get(name: string): string | null };

export function parseListFilter(params: Params): ListFilter {
	const type = params.get('type');
	const filter: ListFilter = {
		period: parsePeriod(params.get('period') ?? ''),
		search: params.get('q') ?? ''
	};
	const currency = params.get('currency') ?? '';
	if (/^[A-Z]{3}$/.test(currency)) filter.currency = currency;
	if (type !== 'income' && type !== 'expense') return filter;
	filter.type = type;
	filter.primary = params.get('primary') || undefined;
	if (filter.primary) filter.secondary = params.get('secondary') || undefined;
	return filter;
}

/** The query of the address, without "?". Empty for a filter that lets everything through. */
export function listFilterQuery(filter: ListFilter): string {
	const { period, type, primary, secondary, search, currency } = filter;
	const params = new URLSearchParams();
	const set = (name: string, value: string | undefined) => {
		if (value) params.set(name, value);
	};
	set('period', periodText(period));
	set('type', type);
	if (type) set('primary', primary);
	if (type && primary) set('secondary', secondary);
	set('q', search);
	set('currency', currency);
	return params.toString();
}

export type CategoryChoice = { name: string; secondaries: string[] };

const sorted = (names: Iterable<string>) => [...names].sort((a, b) => a.localeCompare(b));

/**
 * The categories to filter by. Each year has its own, so a period over several years
 * offers the names of all of them once.
 */
export function categoryChoices(
	rows: CategoryRow[],
	type: TransactionType,
	{ begin, end }: Partial<DateRange>
): CategoryChoice[] {
	const names = new Map<string, Set<string>>();
	for (const row of rows) {
		if (row.category_type !== type) continue;
		if (begin && row.year < Number(begin.slice(0, 4))) continue;
		if (end && row.year > Number(end.slice(0, 4))) continue;
		const secondaries = names.get(row.primary) ?? new Set();
		if (row.secondary) secondaries.add(row.secondary);
		names.set(row.primary, secondaries);
	}
	return sorted(names.keys()).map((name) => ({ name, secondaries: sorted(names.get(name)!) }));
}
