import { describe, expect, it } from 'vitest';
import { fromIsoDate, monthKey, monthRange, toIsoDate, yearRange } from '../../src/index.ts';

describe('dates', () => {
	it('uses the local date just after midnight and just before it', () => {
		expect(toIsoDate(new Date(2026, 0, 1, 0, 5))).toBe('2026-01-01');
		expect(toIsoDate(new Date(2026, 11, 31, 23, 55))).toBe('2026-12-31');
	});

	it('reads a date as local midnight', () => {
		const date = fromIsoDate('2026-03-09');
		expect([date.getFullYear(), date.getMonth(), date.getDate(), date.getHours()]).toEqual([
			2026, 2, 9, 0
		]);
		expect(toIsoDate(date)).toBe('2026-03-09');
	});

	it.each([
		[2028, 2, '2028-02-01', '2028-02-29'], // leap year
		[2026, 2, '2026-02-01', '2026-02-28'],
		[2026, 12, '2026-12-01', '2026-12-31'],
		[2026, 1, '2026-01-01', '2026-01-31']
	])('monthRange(%d, %d)', (year, month, begin, end) => {
		expect(monthRange(year, month)).toEqual({ begin, end });
	});

	it('gives the range of a year and the key of a month', () => {
		expect(yearRange(2026)).toEqual({ begin: '2026-01-01', end: '2026-12-31' });
		expect(monthKey(2026, 3)).toBe('2026-03');
		expect(monthKey(2026, 11)).toBe('2026-11');
	});
});
