import { describe, expect, it } from 'vitest';
import { formatAmount } from '../src/index.ts';

describe('formatAmount', () => {
	it('groups thousands and keeps two decimals', () => {
		expect(formatAmount(1234567.891, 'dot_comma')).toBe('1.234.567,89');
		expect(formatAmount(0, 'comma_dot')).toBe('0.00');
	});
});
