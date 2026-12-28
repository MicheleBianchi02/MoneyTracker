// Turns the summary endpoint's answer into chart and table data. Amounts are not
// rounded here: round only when displaying, or totals stop adding up.
import type { ConvertedValue, Summary, TransactionType } from './api/types.ts';
import { monthKey, type Month } from './dates.ts';

/** How the backend labels amounts recorded directly on the primary category. */
const NO_SECONDARY = 'N/A';

/** share goes from 0 to 1 and always refers to the overall total. */
export type SecondaryTotal = { name: string | null; total: number; share: number };
export type PrimaryTotal = {
	name: string;
	total: number;
	share: number;
	secondaries: SecondaryTotal[];
};

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
const largestFirst = (a: { total: number }, b: { total: number }) => b.total - a.total;

/**
 * A primary with all its subcategories, or only one of these. A secondary that is null
 * means what was recorded directly on the primary.
 */
export type ReportCategory = { primary: string; secondary?: string | null };

/** Amounts by month ("2026-03") of one category or of all. */
function amountsOf(summary: Summary, category?: ReportCategory): Record<string, number>[] {
	return Object.entries(summary)
		.filter(([primary]) => !category || primary === category.primary)
		.flatMap(([, secondaries]) => Object.entries(secondaries))
		.filter(
			([secondary]) =>
				category?.secondary === undefined || secondary === (category.secondary ?? NO_SECONDARY)
		)
		.map(([, amounts]) => amounts);
}

/**
 * Twelve amounts, January first, of one category or of all. Months without transactions
 * are 0.
 */
export function monthlyTotals(summary: Summary, year: number, category?: ReportCategory): number[] {
	const amounts = amountsOf(summary, category);
	return Array.from({ length: 12 }, (_, index) =>
		sum(amounts.map((months) => months[monthKey(year, index + 1)] ?? 0))
	);
}

/** One amount for each of the given months, of one category or of all. */
export function amountsByMonth(
	summary: Summary,
	months: Month[],
	category?: ReportCategory
): number[] {
	const amounts = amountsOf(summary, category);
	return months.map(({ year, month }) =>
		sum(amounts.map((byMonth) => byMonth[monthKey(year, month)] ?? 0))
	);
}

/**
 * One amount per year, both ends included. Every year has its own categories: those
 * with the same name count as one.
 */
export function yearlyTotals(
	summary: Summary,
	from: number,
	to: number,
	category?: ReportCategory
): number[] {
	return Array.from({ length: to - from + 1 }, (_, index) =>
		sum(monthlyTotals(summary, from + index, category))
	);
}

/** The first and the last year with an amount. */
export function summaryYears(summary: Summary): { first: number; last: number } | null {
	const years = amountsOf(summary)
		.flatMap((months) => Object.keys(months))
		.map((month) => Number(month.slice(0, 4)));
	return years.length > 0 ? { first: Math.min(...years), last: Math.max(...years) } : null;
}

/**
 * Totals per category from largest to smallest, for the whole summary or between two
 * months ("2026-03"), both included. Categories without an amount are left out. A
 * secondary named null holds what was recorded directly on the primary.
 */
export function categoryTotals(
	summary: Summary,
	{ from = '', to = '9999-12' }: { from?: string; to?: string } = {}
): PrimaryTotal[] {
	const isWanted = ([month]: [string, number]) => month >= from && month <= to;
	const primaries = Object.entries(summary)
		.map(([name, bySecondary]) => {
			const secondaries = Object.entries(bySecondary)
				.map(([secondary, amounts]) => ({
					name: secondary === NO_SECONDARY ? null : secondary,
					total: sum(
						Object.entries(amounts)
							.filter(isWanted)
							.map(([, amount]) => amount)
					)
				}))
				.filter(({ total }) => total !== 0)
				.sort(largestFirst);
			return { name, total: sum(secondaries.map(({ total }) => total)), secondaries };
		})
		.filter(({ secondaries }) => secondaries.length > 0)
		.sort(largestFirst);

	const overall = sum(primaries.map(({ total }) => total));
	const share = (total: number) => (overall === 0 ? 0 : total / overall);
	return primaries.map((primary) => ({
		...primary,
		share: share(primary.total),
		secondaries: primary.secondaries.map((item) => ({ ...item, share: share(item.total) }))
	}));
}

/** Total spent by the end of each day of a month, from day 1 to lastDay. */
export function cumulativeExpenses(
	values: ConvertedValue[],
	month: Month,
	lastDay: number
): number[] {
	const days = Array<number>(lastDay).fill(0);
	const key = monthKey(month.year, month.month);
	for (const { date, type, value } of values) {
		const day = Number(date.slice(8));
		if (type === 'expense' && date.startsWith(key) && day <= lastDay) days[day - 1]! += value;
	}
	let total = 0;
	return days.map((value) => (total += value));
}

/** Income or expenses from day 1 to lastDay of a month. */
export function totalUntil(
	values: ConvertedValue[],
	type: TransactionType,
	month: Month,
	lastDay: number
): number {
	const key = monthKey(month.year, month.month);
	return sum(
		values
			.filter((row) => row.type === type && row.date.startsWith(key))
			.filter(({ date }) => Number(date.slice(8)) <= lastDay)
			.map(({ value }) => value)
	);
}

/** Round values for the grid lines of a chart, from 0 to at least the highest one. */
export function chartScale(highest: number): number[] {
	const target = Math.max(highest, 1);
	const power = 10 ** Math.floor(Math.log10(target / 2));
	const step = power * ([5, 2, 1].find((factor) => factor * power <= target / 2) ?? 1);
	return Array.from({ length: Math.ceil(target / step) + 1 }, (_, index) => index * step);
}

/** Like chartScale, but reaches below 0 when the lowest value does. 0 is always a line. */
export function chartRange(lowest: number, highest: number): number[] {
	if (lowest >= 0) return chartScale(highest);
	const [, step = 1] = chartScale(Math.max(highest, -lowest));
	const from = Math.floor(lowest / step);
	const to = Math.max(Math.ceil(highest / step), 0);
	return Array.from({ length: to - from + 1 }, (_, index) => (from + index) * step);
}

/**
 * The categories a chart can show, each followed by its subcategories, from largest to
 * smallest. The chosen one is always there, even if this year has none of it.
 */
export function reportCategories(summary: Summary, chosen?: ReportCategory): ReportCategory[] {
	const all = categoryTotals(summary).flatMap(({ name: primary, secondaries }) => [
		{ primary },
		...(secondaries.some(({ name }) => name !== null)
			? secondaries.map(({ name: secondary }) => ({ primary, secondary }))
			: [])
	]);
	const missing = chosen && !all.some((category) => isSameCategory(category, chosen));
	return missing ? [chosen, ...all] : all;
}

export const isSameCategory = (a: ReportCategory, b: ReportCategory) =>
	a.primary === b.primary && a.secondary === b.secondary;

/** A row of a table with one column per month or year. name is null for "no subcategory". */
export type PivotRow = {
	name: string | null;
	values: number[];
	total: number;
	/** Empty if everything was recorded directly on the category. */
	secondaries: PivotRow[];
};

/**
 * One row per category with its subcategories, by name. columns are months ("2026-03")
 * or years ("2026"). The categories of known get a row even without amounts.
 */
export function pivotRows(
	summary: Summary,
	columns: string[],
	known: { primary: string; secondary: string | null }[] = []
): PivotRow[] {
	const names = new Map<string, Set<string>>();
	const add = (primary: string, secondary: string | null) => {
		const secondaries = names.get(primary) ?? new Set();
		if (secondary !== null) secondaries.add(secondary);
		names.set(primary, secondaries);
	};
	for (const { primary, secondary } of known) add(primary, secondary);
	for (const [primary, bySecondary] of Object.entries(summary)) {
		for (const secondary of Object.keys(bySecondary)) add(primary, secondary);
	}

	const byName = (a: string, b: string) => a.localeCompare(b);
	const row = (name: string | null, values: number[], secondaries: PivotRow[] = []) => ({
		name,
		values,
		total: sum(values),
		secondaries
	});
	return [...names.keys()].sort(byName).map((primary) => {
		const secondaries = [...names.get(primary)!]
			.sort((a, b) => Number(a === NO_SECONDARY) - Number(b === NO_SECONDARY) || byName(a, b))
			.map((secondary) => {
				const amounts = Object.entries(summary[primary]?.[secondary] ?? {});
				const values = columns.map((column) =>
					sum(amounts.filter(([month]) => month.startsWith(column)).map(([, amount]) => amount))
				);
				return row(secondary === NO_SECONDARY ? null : secondary, values);
			})
			.filter(({ name, total }) => name !== null || total !== 0);
		const values = columns.map((_, index) => sum(secondaries.map((item) => item.values[index]!)));
		const isDivided = secondaries.some(({ name }) => name !== null);
		return row(primary, values, isDivided ? secondaries : []);
	});
}

/** The sums of all rows, by column. */
export const pivotTotals = (rows: PivotRow[], columns: number): number[] =>
	Array.from({ length: columns }, (_, index) => sum(rows.map(({ values }) => values[index] ?? 0)));

/** column: the position of a month or year. */
export type PivotOrder = { column: 'name' | 'total' | 'average' | number; descending: boolean };

/** A sorted copy, with the subcategories sorted in the same way inside their category. */
export function sortPivot(
	rows: PivotRow[],
	{ column, descending }: PivotOrder,
	averaged: number
): PivotRow[] {
	const direction = descending ? -1 : 1;
	const value = (row: PivotRow) => {
		if (column === 'average') return averageOf(row.values, averaged);
		return typeof column === 'number' ? (row.values[column] ?? 0) : row.total;
	};
	const byName = (a: PivotRow, b: PivotRow) => {
		if (a.name === null || b.name === null)
			return Number(a.name === null) - Number(b.name === null);
		return a.name.localeCompare(b.name);
	};
	const compare = (a: PivotRow, b: PivotRow) => {
		if (column !== 'name') return direction * (value(a) - value(b)) || byName(a, b);
		return a.name === null || b.name === null ? byName(a, b) : direction * byName(a, b);
	};
	return rows
		.map((row) => ({ ...row, secondaries: row.secondaries.toSorted(compare) }))
		.sort(compare);
}

/** The average of the first values. */
export const averageOf = (values: number[], count: number): number =>
	count > 0 ? sum(values.slice(0, count)) / count : 0;

/** How many months of a year count for an average: up to this one in the current year. */
export function averagedMonths(year: number, today: Date): number {
	return year === today.getFullYear() ? today.getMonth() + 1 : 12;
}

/**
 * The largest categories, which a chart shows one by one, and the names of the others,
 * which it adds together. From largest to smallest.
 */
export function chartGroups(summary: Summary, most: number): { names: string[]; others: string[] } {
	const names = categoryTotals(summary).map(({ name }) => name);
	return { names: names.slice(0, most), others: names.slice(most) };
}

/** What was earned or spent on each day with an amount. */
export function dailyTotals(values: ConvertedValue[], type: TransactionType): Map<string, number> {
	const days = new Map<string, number>();
	for (const row of values) {
		if (row.type === type) days.set(row.date, (days.get(row.date) ?? 0) + row.value);
	}
	return days;
}

/**
 * A function from an amount to its shade: 0 for nothing, then 1 to levels. Every shade
 * gets about as many days, so one very expensive day doesn't make all the others pale.
 */
export function shadeLevels(amounts: Iterable<number>, levels: number): (amount: number) => number {
	const sorted = [...amounts].filter((amount) => amount > 0).sort((a, b) => a - b);
	const limits = Array.from(
		{ length: levels - 1 },
		(_, index) => sorted[Math.ceil(((index + 1) * sorted.length) / levels) - 1] ?? 0
	);
	return (amount) => (amount > 0 ? 1 + limits.filter((limit) => amount > limit).length : 0);
}
