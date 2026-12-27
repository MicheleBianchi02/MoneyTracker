import { describe, expect, it } from 'vitest';
import {
	addMonths,
	daysInMonth,
	fromIsoDate,
	isIsoDate,
	monthKey,
	monthRange,
	parseMonthKey,
	toIsoDate,
	yearRange
} from '../../src/index.ts';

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

describe('months', () => {
	it('reads a month key and refuses anything else', () => {
		expect(parseMonthKey('2026-03')).toEqual({ year: 2026, month: 3 });
		for (const text of [null, '', '2026', '2026-00', '2026-13', '2026-3', '2026-03-01', 'abc']) {
			expect(parseMonthKey(text)).toBeNull();
		}
	});

	it('moves across years', () => {
		expect(addMonths({ year: 2026, month: 12 }, 1)).toEqual({ year: 2027, month: 1 });
		expect(addMonths({ year: 2026, month: 1 }, -1)).toEqual({ year: 2025, month: 12 });
		expect(addMonths({ year: 2026, month: 5 }, -17)).toEqual({ year: 2024, month: 12 });
	});

	it('knows the length of a month and which dates exist', () => {
		expect(daysInMonth({ year: 2028, month: 2 })).toBe(29);
		expect(daysInMonth({ year: 2026, month: 12 })).toBe(31);
		expect(isIsoDate('2028-02-29')).toBe(true);
		for (const text of ['2026-02-29', '2026-2-1', '', '2026-12-01x']) {
			expect(isIsoDate(text)).toBe(false);
		}
	});
});
