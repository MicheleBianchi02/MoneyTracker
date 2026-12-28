import { describe, expect, it } from 'vitest';
import {
	amountsByMonth,
	categoryTotals,
	chartRange,
	chartScale,
	cumulativeExpenses,
	monthlyTotals,
	reportCategories,
	summaryYears,
	totalUntil,
	yearlyTotals,
	type ConvertedValue,
	type ReportCategory,
	type Summary
} from '../../src/index.ts';

const summary: Summary = {
	Food: { Market: { '2026-01': 30, '2026-12': 20 }, 'N/A': { '2026-12': 10 } },
	Home: { Rent: { '2026-01': 140 } }
};

describe('monthlyTotals', () => {
	it('adds up all categories and fills missing months with 0', () => {
		expect(monthlyTotals(summary, 2026)).toEqual([170, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 30]);
	});

	it('can be limited to a category or a subcategory', () => {
		const ends = (category: ReportCategory) => {
			const months = monthlyTotals(summary, 2026, category);
			return [months[0], months[11]];
		};
		expect(ends({ primary: 'Food' })).toEqual([30, 30]);
		expect(ends({ primary: 'Food', secondary: 'Market' })).toEqual([30, 20]);
		expect(ends({ primary: 'Food', secondary: null })).toEqual([0, 10]);
		expect(ends({ primary: 'Travel' })).toEqual([0, 0]);
	});

	it('ignores other years and handles an empty summary', () => {
		expect(monthlyTotals(summary, 2025)).toEqual(Array(12).fill(0));
		expect(monthlyTotals({}, 2026)).toEqual(Array(12).fill(0));
	});
});

describe('categoryTotals', () => {
	it('sorts from largest to smallest, with shares of the overall total', () => {
		expect(categoryTotals(summary)).toEqual([
			{
				name: 'Home',
				total: 140,
				share: 0.7,
				secondaries: [{ name: 'Rent', total: 140, share: 0.7 }]
			},
			{
				name: 'Food',
				total: 60,
				share: 0.3,
				secondaries: [
					{ name: 'Market', total: 50, share: 0.25 },
					{ name: null, total: 10, share: 0.05 }
				]
			}
		]);
	});

	it('can be limited to one month, leaving out categories without amounts', () => {
		const december = categoryTotals(summary, { from: '2026-12', to: '2026-12' });
		expect(december.map(({ name, total, share }) => [name, total, share])).toEqual([
			['Food', 30, 1]
		]);
		expect(december[0]?.secondaries.map(({ name }) => name)).toEqual(['Market', null]);
	});

	it('handles an empty summary', () => {
		expect(categoryTotals({})).toEqual([]);
	});
});

describe('cumulativeExpenses', () => {
	const values = [
		{ id: 1, date: '2026-12-03', type: 'expense' as const, value: 5 },
		{ id: 2, date: '2026-12-01', type: 'expense' as const, value: 10 },
		{ id: 3, date: '2026-12-03', type: 'expense' as const, value: 1 },
		{ id: 4, date: '2026-12-05', type: 'expense' as const, value: 100 },
		{ id: 6, date: '2026-12-02', type: 'income' as const, value: 1900 },
		{ id: 5, date: '2026-11-02', type: 'expense' as const, value: 7 }
	];

	it('adds up day by day, only that month and only until the last day', () => {
		expect(cumulativeExpenses(values, { year: 2026, month: 12 }, 4)).toEqual([10, 10, 16, 16]);
		expect(cumulativeExpenses([], { year: 2026, month: 12 }, 2)).toEqual([0, 0]);
	});
});

describe('totals of a year', () => {
	it('are the same by month and by category, also with cents', () => {
		const cents: Summary = {
			A: { X: { '2026-01': 0.1, '2026-02': 0.2 }, 'N/A': { '2026-02': 1234.56 } },
			B: { 'N/A': { '2026-01': 99.99, '2026-07': 0.01 } }
		};
		const total = (values: number[]) => values.reduce((sum, value) => sum + value, 0);
		const months = monthlyTotals(cents, 2026);
		expect(total(months)).toBeCloseTo(1334.86, 8);
		expect(total(categoryTotals(cents).map((item) => item.total))).toBeCloseTo(1334.86, 8);
		expect(total(categoryTotals(cents).map((item) => item.share))).toBeCloseTo(1, 8);
		months.forEach((value, index) => {
			const key = `2026-${String(index + 1).padStart(2, '0')}`;
			const month = categoryTotals(cents, { from: key, to: key });
			expect(total(month.map((item) => item.total))).toBeCloseTo(value, 8);
		});
	});
});

describe('chartScale', () => {
	it.each([
		[0, [0, 0.5, 1]],
		[7, [0, 2, 4, 6, 8]],
		[100, [0, 50, 100]],
		[170, [0, 50, 100, 150, 200]],
		[1900, [0, 500, 1000, 1500, 2000]]
	])('%d', (highest, lines) => {
		expect(chartScale(highest)).toEqual(lines);
	});
});

describe('reportCategories', () => {
	const food = [
		{ primary: 'Food' },
		{ primary: 'Food', secondary: 'Market' },
		{ primary: 'Food', secondary: null }
	];

	it('lists subcategories below their category, and only if there are any', () => {
		expect(reportCategories({ ...summary, Health: { 'N/A': { '2026-05': 1 } } })).toEqual([
			{ primary: 'Home' },
			{ primary: 'Home', secondary: 'Rent' },
			...food,
			{ primary: 'Health' }
		]);
	});

	it('keeps the chosen one, once', () => {
		const onlyFood: Summary = { Food: summary['Food']! };
		expect(reportCategories(onlyFood, { primary: 'Food', secondary: null })).toEqual(food);
		expect(reportCategories(onlyFood, { primary: 'Old' })).toEqual([{ primary: 'Old' }, ...food]);
	});
});

describe('several years', () => {
	const years: Summary = {
		Food: { Market: { '2023-01': 10, '2025-12': 5 }, 'N/A': { '2025-01': 1 } },
		Old: { 'N/A': { '2023-06': 100 } }
	};

	it('finds the first and the last one', () => {
		expect(summaryYears(years)).toEqual({ first: 2023, last: 2025 });
		expect(summaryYears({})).toBeNull();
	});

	it('adds up each one, also of one category', () => {
		expect(yearlyTotals(years, 2023, 2025)).toEqual([110, 0, 6]);
		expect(yearlyTotals(years, 2024, 2026)).toEqual([0, 6, 0]);
		expect(yearlyTotals(years, 2023, 2025, { primary: 'Food' })).toEqual([10, 0, 6]);
		expect(yearlyTotals(years, 2025, 2025, { primary: 'Food', secondary: null })).toEqual([1]);
	});

	it('limits the categories to the chosen ones', () => {
		const totals = categoryTotals(years, { from: '2024-01', to: '2025-12' });
		expect(totals.map(({ name, total }) => [name, total])).toEqual([['Food', 6]]);
		expect(categoryTotals(years).map(({ total }) => total)).toEqual([100, 16]);
	});
});

describe('amountsByMonth', () => {
	const months = [
		{ year: 2025, month: 12 },
		{ year: 2026, month: 1 },
		{ year: 2026, month: 12 }
	];

	it('gives the months in the order asked, also over two years', () => {
		expect(amountsByMonth(summary, months)).toEqual([0, 170, 30]);
		expect(amountsByMonth(summary, months, { primary: 'Food' })).toEqual([0, 30, 30]);
		expect(amountsByMonth({}, months)).toEqual([0, 0, 0]);
	});
});

describe('totalUntil', () => {
	const value = (date: string, type: 'income' | 'expense', amount: number): ConvertedValue => ({
		id: amount,
		date,
		type,
		value: amount
	});
	const values = [
		value('2026-11-30', 'expense', 1),
		value('2026-12-01', 'expense', 2),
		value('2026-12-10', 'expense', 4),
		value('2026-12-10', 'income', 8),
		value('2026-12-11', 'expense', 16)
	];

	it('counts one type, up to and including the day', () => {
		const month = { year: 2026, month: 12 };
		expect(totalUntil(values, 'expense', month, 10)).toBe(6);
		expect(totalUntil(values, 'income', month, 10)).toBe(8);
		expect(totalUntil(values, 'income', month, 9)).toBe(0);
	});
});

describe('chartRange', () => {
	it('equals chartScale when nothing is below 0', () => {
		expect(chartRange(0, 170)).toEqual(chartScale(170));
		expect(chartRange(0, 0)).toEqual(chartScale(0));
	});

	it('goes below 0 in the same steps', () => {
		expect(chartRange(-30, 170)).toEqual([-50, 0, 50, 100, 150, 200]);
		expect(chartRange(-120, -10)).toEqual([-150, -100, -50, 0]);
	});

	it('covers every value', () => {
		for (const [low, high] of [
			[-1234, 99],
			[-0.4, 12.7],
			[-5, 5]
		] as const) {
			const lines = chartRange(low, high);
			expect(lines[0]).toBeLessThanOrEqual(low);
			expect(lines.at(-1)).toBeGreaterThanOrEqual(high);
			expect(lines).toContain(0);
		}
	});
});
