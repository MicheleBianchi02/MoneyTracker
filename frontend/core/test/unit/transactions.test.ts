import { describe, expect, it } from 'vitest';
import {
	groupByDay,
	groupByMonth,
	matchesSearch,
	mergeTransactions,
	nextPage,
	sortTransactions,
	totalsOf,
	type Transaction
} from '../../src/index.ts';

const row = (id: number, date: string): Transaction => ({
	id,
	id_user: 1,
	tr_date: date,
	tr_type: 'expense',
	primary: 'Food',
	secondary: null,
	name: `Row ${id}`,
	value: 1,
	currency: 'EUR',
	description: ''
});
const ids = (rows: Transaction[]) => rows.map(({ id }) => id);

describe('mergeTransactions', () => {
	it('removes duplicates and puts the newest first, then the last recorded', () => {
		const rows = [row(5, '2026-12-03'), row(2, '2026-12-02')];
		const page = [row(2, '2026-12-02'), row(9, '2026-12-02'), row(7, '2026-11-30')];
		expect(ids(mergeTransactions(rows, page))).toEqual([5, 9, 2, 7]);
	});
});

describe('nextPage', () => {
	it('starts again from the oldest day, with room for its known rows', () => {
		const rows = [row(3, '2026-12-03'), row(2, '2026-12-02'), row(1, '2026-12-02')];
		expect(nextPage(rows, 50)).toEqual({ end: '2026-12-02', limit: 52 });
		expect(nextPage([], 50)).toEqual({ end: undefined, limit: 50 });
	});

	it('never loses a row, even if the backend shuffles each day on every request', () => {
		// 90 rows on one day is more than a page.
		const all = [
			...Array.from({ length: 90 }, (_, i) => row(i + 1, '2026-12-10')),
			...Array.from({ length: 40 }, (_, i) => row(i + 100, `2026-11-${10 + (i % 15)}`))
		];
		const backend = (end: string | undefined, limit: number) =>
			all
				.filter(({ tr_date }) => !end || tr_date <= end)
				.map((item) => ({ item, random: Math.random() }))
				.sort((a, b) => b.item.tr_date.localeCompare(a.item.tr_date) || a.random - b.random)
				.slice(0, limit)
				.map(({ item }) => item);

		let rows: Transaction[] = [];
		for (let request = 0; request < 10; request++) {
			const { end, limit } = nextPage(rows, 20);
			const page = backend(end, limit);
			rows = mergeTransactions(rows, page);
			if (page.length < limit) break;
		}
		expect(ids(rows).sort((a, b) => a - b)).toEqual(ids(all).sort((a, b) => a - b));
	});
});

describe('groupByDay', () => {
	it('keeps the order', () => {
		const days = groupByDay([row(3, '2026-12-03'), row(2, '2026-12-02'), row(1, '2026-12-02')]);
		expect(days.map(({ date, transactions }) => [date, ids(transactions)])).toEqual([
			['2026-12-03', [3]],
			['2026-12-02', [2, 1]]
		]);
		expect(groupByDay([])).toEqual([]);
	});
});

describe('groupByMonth', () => {
	it('separates the same month of different years', () => {
		const rows = [
			row(4, '2026-12-03'),
			row(3, '2026-12-01'),
			row(2, '2026-11-30'),
			row(1, '2025-11-30')
		];
		expect(
			groupByMonth(rows).map(({ year, month, transactions }) => [year, month, ids(transactions)])
		).toEqual([
			[2026, 12, [4, 3]],
			[2026, 11, [2]],
			[2025, 11, [1]]
		]);
	});
});

describe('matchesSearch', () => {
	const coffee = { ...row(1, '2026-12-01'), name: 'Caffè al bar', description: 'With Anna\nRome' };

	it.each(['caff', 'BAR', 'caffe', 'anna', 'rome caffè', ' bar ', ''])('finds %j', (search) => {
		expect(matchesSearch(coffee, search)).toBe(true);
	});

	it.each(['tea', 'bar milan', 'food', 'barwith'])('does not find %j', (search) => {
		expect(matchesSearch(coffee, search)).toBe(false);
	});
});

describe('totalsOf', () => {
	const rows = [row(1, '2026-12-03'), { ...row(2, '2026-12-02'), tr_type: 'income' as const }];

	it('adds up the converted amounts, not the original ones', () => {
		const amounts = new Map([
			[1, 5.5],
			[2, 20]
		]);
		expect(totalsOf(rows, amounts)).toEqual({ income: 20, expense: 5.5 });
		expect(totalsOf([], amounts)).toEqual({ income: 0, expense: 0 });
	});

	it('gives no total while an amount is missing', () => {
		expect(totalsOf(rows, new Map([[1, 5.5]]))).toBeNull();
	});
});

describe('sortTransactions', () => {
	const rows = [
		{ ...row(4, '2026-12-04'), name: 'bread', value: 9, description: 'b' },
		{ ...row(3, '2026-12-03'), name: 'Apple', value: 2, secondary: 'Market' },
		{ ...row(2, '2026-12-02'), name: 'Pay', value: 5, tr_type: 'income' as const },
		{ ...row(1, '2026-12-01'), name: 'Apple', value: 1, secondary: 'Bar', description: 'a' }
	];
	const sorted = (key: Parameters<typeof sortTransactions>[1]['key'], descending = false) =>
		ids(sortTransactions(rows, { key, descending }, new Map([[1, 100]])));

	it('sorts by text without changing the rows, newest first among equals', () => {
		expect(sorted('name')).toEqual([3, 1, 4, 2]);
		expect(sorted('name', true)).toEqual([2, 4, 3, 1]);
		expect(ids(rows)).toEqual([4, 3, 2, 1]);
	});

	it('keeps empty texts last in both directions', () => {
		expect(sorted('secondary')).toEqual([1, 3, 4, 2]);
		expect(sorted('secondary', true)).toEqual([3, 1, 4, 2]);
		expect(sorted('description')).toEqual([1, 4, 3, 2]);
	});

	it('compares converted amounts, with expenses below zero', () => {
		expect(sorted('amount')).toEqual([1, 4, 3, 2]);
		expect(sorted('amount', true)).toEqual([2, 3, 4, 1]);
	});

	it('sorts by date', () => {
		expect(sorted('date')).toEqual([1, 2, 3, 4]);
	});
});
