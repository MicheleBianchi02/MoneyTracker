import type { ValueFormat } from './api/types.ts';

const SEPARATORS: Record<Exclude<ValueFormat, 'scientific'>, [group: string, decimal: string]> = {
	comma_dot: [',', '.'],
	dot_comma: ['.', ','],
	space_comma: ['\u00a0', ','], // no-break space, so amounts never wrap
	space_dot: ['\u00a0', '.'],
	apo_dot: ["'", '.'],
	apo_comma: ["'", ','],
	indian: [',', '.'],
	no_separator: ['', '.']
};

/** Formats the absolute value with two decimals. The caller adds sign and currency. */
export function formatAmount(value: number, format: ValueFormat): string {
	const abs = Math.abs(value);
	if (format === 'scientific') return abs.toExponential(2);
	const [group, decimal] = SEPARATORS[format];
	const [integer = '0', fraction = '00'] = abs.toFixed(2).split('.');
	const pattern = format === 'indian' ? /\B(?=(\d{2})+\d$)/g : /\B(?=(\d{3})+$)/g;
	return integer.replace(pattern, group) + decimal + fraction;
}

/** The text to edit an existing amount: the user's decimal separator, no grouping. */
export function amountToInput(value: number, format: ValueFormat): string {
	const decimal = format === 'scientific' ? '.' : SEPARATORS[format][1];
	return Math.abs(value).toFixed(2).replace('.', decimal);
}

// "1250", "12,5", "12.50", ",50"
const PLAIN = /^(\d*)(?:[.,](\d{0,2}))?$/;
// "1.234", "1,234,567.89", "1 234,5": groups of three, one kind of separator
const GROUPED = /^([1-9]\d{0,2}(?:([.,' ])\d{3})(?:\2\d{3})*)(?:(?!\2)[.,](\d{0,2}))?$/;
// "12,34,567.89"
const INDIAN = /^([1-9]\d?(?:,\d{2})*,\d{3})(?:\.(\d{0,2}))?$/;

/**
 * Reads what a person typed: "12,50", "12.50", "1.234,56", "1,234.56", "1 234".
 * A single separator followed by three digits groups thousands: "1.234" is 1234.
 * Returns null for anything malformed ("0.125", "1.2.3") or not above zero, so a
 * typing mistake never becomes a different amount.
 */
export function parseAmount(input: string): number | null {
	const text = input
		.trim()
		.replace(/[\u00a0\u202f]/g, ' ')
		.replace(/\u2019/g, "'");

	let integer: string | undefined;
	let fraction: string | undefined;
	let match: RegExpExecArray | null;
	if ((match = PLAIN.exec(text))) [, integer, fraction] = match;
	else if ((match = GROUPED.exec(text))) [, integer, , fraction] = match;
	else if ((match = INDIAN.exec(text))) [, integer, fraction] = match;
	else return null;

	const value = Number(`${integer?.replace(/\D/g, '') || '0'}.${fraction || '0'}`);
	return Number.isFinite(value) && value > 0 ? value : null;
}
