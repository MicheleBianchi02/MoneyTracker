import { describe, expect, it } from 'vitest';
import {
	categoryNameProblem,
	colorIndex,
	copyCategoriesToYear,
	groupCategories,
	yearToCopy,
	type CategoryRow
} from '../../src/index.ts';

const row = (
	idPrimary: number,
	primary: string,
	idSecondary: number | null = null,
	secondary: string | null = null,
	type: 'income' | 'expense' = 'expense'
): CategoryRow => ({
	id_primary: idPrimary,
	id_secondary: idSecondary,
	id_user: 1,
	year: 2026,
	category_type: type,
	primary,
	secondary
});

// Like the backend, this lists a secondary before its own primary.
const rows = [
	row(1, 'Food', 11, 'Market'),
	row(1, 'Food', 10, 'Bar'),
	row(1, 'Food'),
	row(3, 'Salary', null, null, 'income'),
	row(2, 'Bills')
];

describe('copyCategoriesToYear', () => {
	it('puts primaries first and changes only the year', () => {
		const copy = copyCategoriesToYear(rows, 2027);
		expect(copy.map(({ primary, secondary }) => [primary, secondary])).toEqual([
			['Food', null],
			['Salary', null],
			['Bills', null],
			['Food', 'Market'],
			['Food', 'Bar']
		]);
		expect(copy[1]).toEqual({
			year: 2027,
			category_type: 'income',
			primary: 'Salary',
			secondary: null
		});
	});

	it('leaves the original rows alone', () => {
		copyCategoriesToYear(rows, 2027);
		expect(rows.every(({ year }) => year === 2026)).toBe(true);
	});
});

describe('groupCategories', () => {
	it('splits by type, nests secondaries, sorts by name and keeps the right ids', () => {
		expect(groupCategories(rows)).toEqual({
			income: [{ id: 3, name: 'Salary', secondaries: [] }],
			expense: [
				{ id: 2, name: 'Bills', secondaries: [] },
				{
					id: 1,
					name: 'Food',
					secondaries: [
						{ id: 10, name: 'Bar' },
						{ id: 11, name: 'Market' }
					]
				}
			]
		});
	});

	it('handles a user without categories', () => {
		expect(groupCategories([])).toEqual({ income: [], expense: [] });
	});
});

describe('colorIndex', () => {
	it('is stable, in range and spreads names over the colours', () => {
		const names = ['Food', 'Home', 'Transport', 'Leisure', 'Health', 'Salary', 'Gifts', 'Café'];
		const colors = names.map((name) => colorIndex(name, 10));
		expect(colors).toEqual(names.map((name) => colorIndex(name, 10)));
		expect(colors.every((color) => color >= 0 && color < 10)).toBe(true);
		expect(new Set(colors).size).toBeGreaterThan(4);
	});
});

describe('categoryNameProblem', () => {
	it.each([
		['Travel', null],
		['', 'empty'],
		['   ', 'empty'],
		['Food', 'duplicate'],
		[' food ', 'duplicate'],
		['Food 2', null]
	])('%j -> %j', (name, problem) => {
		expect(categoryNameProblem(name, ['Food', 'Bar'])).toBe(problem);
	});
});

describe('yearToCopy', () => {
	const years = (...list: number[]) => list.map((year) => ({ ...rows[0]!, year }));

	it('prefers the closest year before', () => {
		expect(yearToCopy(years(2023, 2025, 2028), 2027)).toBe(2025);
		expect(yearToCopy(years(2029, 2028), 2027)).toBe(2028);
		expect(yearToCopy(years(2027), 2027)).toBeNull();
		expect(yearToCopy([], 2027)).toBeNull();
	});
});
