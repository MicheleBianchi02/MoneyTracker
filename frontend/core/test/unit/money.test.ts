import { describe, expect, it } from 'vitest';
import { amountToInput, formatAmount, parseAmount, type ValueFormat } from '../../src/index.ts';

const NBSP = '\u00a0';

describe('formatAmount', () => {
	it.each<[ValueFormat, string, string, string]>([
		['comma_dot', '0.00', '1,000.00', '1,234,567.89'],
		['dot_comma', '0,00', '1.000,00', '1.234.567,89'],
		['space_comma', '0,00', `1${NBSP}000,00`, `1${NBSP}234${NBSP}567,89`],
		['space_dot', '0.00', `1${NBSP}000.00`, `1${NBSP}234${NBSP}567.89`],
		['apo_dot', '0.00', "1'000.00", "1'234'567.89"],
		['apo_comma', '0,00', "1'000,00", "1'234'567,89"],
		['indian', '0.00', '1,000.00', '12,34,567.89'],
		['scientific', '0.00e+0', '1.00e+3', '1.23e+6'],
		['no_separator', '0.00', '1000.00', '1234567.89']
	])('%s', (format, zero, thousand, large) => {
		expect(formatAmount(0, format)).toBe(zero);
		expect(formatAmount(1000, format)).toBe(thousand);
		expect(formatAmount(1234567.891, format)).toBe(large);
	});

	it('leaves the sign to the caller', () => {
		expect(formatAmount(-12.5, 'comma_dot')).toBe('12.50');
	});
});

describe('parseAmount', () => {
	it.each([
		['12,50', 12.5],
		['12.50', 12.5],
		['12,5', 12.5],
		['1.234,56', 1234.56],
		['1,234.56', 1234.56],
		['1.234', 1234],
		['1,234', 1234],
		['1 234', 1234],
		[`1${NBSP}234,56`, 1234.56],
		["1'234.56", 1234.56],
		['1’234.56', 1234.56],
		['1.234.567', 1234567],
		['12,34,567.89', 1234567.89],
		['1250', 1250],
		['  7 ', 7],
		['12,', 12], // still typing
		[',50', 0.5],
		['0,05', 0.05]
	])('reads %j as %d', (text, value) => {
		expect(parseAmount(text)).toBe(value);
	});

	it.each([
		'',
		' ',
		'0',
		'0,00',
		'-5',
		'abc',
		'12a',
		'1e3',
		'.',
		'0.125', // not 125
		'1.2.3', // not 12.3
		'12.3456',
		'1234.567',
		'1.234.56',
		'1,23,4',
		'1 2',
		'12 50',
		'1.234,567'
	])('rejects %j', (text) => {
		expect(parseAmount(text)).toBeNull();
	});

	it.each<ValueFormat>([
		'comma_dot',
		'dot_comma',
		'space_comma',
		'space_dot',
		'apo_dot',
		'apo_comma',
		'indian',
		'no_separator'
	])('reads back what formatAmount writes in %s', (format) => {
		for (const value of [0.01, 9.99, 100, 1000, 12345.6, 123456.78, 1234567.89]) {
			expect(parseAmount(formatAmount(value, format))).toBe(value);
		}
	});
});

describe('amountToInput', () => {
	it("uses the user's decimal separator and no grouping", () => {
		expect(amountToInput(1234.5, 'dot_comma')).toBe('1234,50');
		expect(amountToInput(1234.5, 'comma_dot')).toBe('1234.50');
		expect(amountToInput(1234.5, 'scientific')).toBe('1234.50');
	});

	it('can always be read back', () => {
		for (const value of [0.01, 7, 999.99, 1234567.89]) {
			expect(parseAmount(amountToInput(value, 'dot_comma'))).toBe(value);
			expect(parseAmount(amountToInput(value, 'indian'))).toBe(value);
		}
	});
});
