import { describe, expect, it } from 'vitest';
import {
	categoryTotals,
	chartScale,
	cumulativeExpenses,
	monthlyTotals,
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
		const december = categoryTotals(summary, '2026-12');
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
			const month = categoryTotals(cents, `2026-${String(index + 1).padStart(2, '0')}`);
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
