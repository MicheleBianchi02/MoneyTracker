import { describe, expect, it } from 'vitest';
import {
	categoryChoices,
	listFilterQuery,
	parseListFilter,
	periodRange,
	type CategoryRow,
	type ListFilter
} from '../../src/index.ts';

const parse = (query: string) => parseListFilter(new URLSearchParams(query));

describe('the filter in the address', () => {
	it.each<ListFilter>([
		{ period: { kind: 'all' }, search: '' },
		{ period: { kind: 'all' }, search: '', currency: 'USD' },
		{ period: { kind: 'month', year: 2026, month: 3 }, type: 'income', search: 'à & b' },
		{ period: { kind: 'year', year: 2025 }, type: 'expense', primary: 'Food & co', search: '' },
		{
			period: { kind: 'custom', begin: '2026-01-05', end: '2026-02-10' },
			type: 'expense',
			primary: 'Food',
			secondary: 'Bar',
			search: 'x '
		}
	])('is read back as it was written: %j', (filter) => {
		expect(parse(listFilterQuery(filter))).toEqual(filter);
	});

	it('is empty when nothing is filtered', () => {
		expect(listFilterQuery({ period: { kind: 'all' }, search: '' })).toBe('');
	});

	it.each(['2026-13', '26', '2026-02-30_2026-03-01', '2026-03-01_2026-01-01', '2026-01-01', 'x'])(
		'ignores the period %j',
		(period) => {
			expect(parse(`period=${period}`).period).toEqual({ kind: 'all' });
		}
	);

	it('drops what the backend would silently ignore', () => {
		expect(parse('primary=Food')).toEqual({ period: { kind: 'all' }, search: '' });
		expect(parse('currency=dollars').currency).toBeUndefined();
		expect(parse('type=nope&primary=Food').type).toBeUndefined();
		expect(parse('type=expense&secondary=Bar').secondary).toBeUndefined();
	});
});

describe('periodRange', () => {
	it('gives the dates of every kind of period', () => {
		expect(periodRange({ kind: 'all' })).toEqual({});
		expect(periodRange({ kind: 'month', year: 2028, month: 2 })).toEqual({
			begin: '2028-02-01',
			end: '2028-02-29'
		});
		expect(periodRange({ kind: 'year', year: 2026 })).toEqual({
			begin: '2026-01-01',
			end: '2026-12-31'
		});
		expect(periodRange({ kind: 'custom', begin: 'a', end: 'b' })).toEqual({ begin: 'a', end: 'b' });
	});
});

describe('categoryChoices', () => {
	const row = (year: number, primary: string, secondary: string | null = null): CategoryRow => ({
		id_primary: 1,
		id_secondary: null,
		id_user: 1,
		year,
		category_type: primary === 'Salary' ? 'income' : 'expense',
		primary,
		secondary
	});
	const rows = [
		row(2026, 'Home'),
		row(2026, 'Food', 'Market'),
		row(2025, 'Food', 'Bar'),
		row(2025, 'Food'),
		row(2024, 'Old'),
		row(2026, 'Salary')
	];

	it('joins the years of the period, without repeating names', () => {
		expect(categoryChoices(rows, 'expense', { begin: '2025-06-01', end: '2026-02-01' })).toEqual([
			{ name: 'Food', secondaries: ['Bar', 'Market'] },
			{ name: 'Home', secondaries: [] }
		]);
		expect(categoryChoices(rows, 'expense', {}).map(({ name }) => name)).toEqual([
			'Food',
			'Home',
			'Old'
		]);
		expect(categoryChoices(rows, 'income', { begin: '2026-01-01', end: '2026-12-31' })).toEqual([
			{ name: 'Salary', secondaries: [] }
		]);
	});
});
