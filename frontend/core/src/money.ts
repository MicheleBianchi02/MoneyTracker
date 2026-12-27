export type ValueFormat =
	| 'comma_dot'
	| 'dot_comma'
	| 'space_comma'
	| 'space_dot'
	| 'apo_dot'
	| 'apo_comma'
	| 'indian'
	| 'scientific'
	| 'no_separator';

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
