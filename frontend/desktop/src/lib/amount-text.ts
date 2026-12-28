import { formatAmount } from '@moneytracker/core';
import { page } from '$app/state';

/**
 * signed and plain show a sign, so the meaning never depends on the colour alone.
 * unsigned is for places where a heading already says what the amount is.
 */
export type Tone = 'signed' | 'plain' | 'unsigned';

/** What would show as 0.00 has no sign. */
export function amountSign(value: number, tone: Tone): '' | '+' | '−' {
	if (tone === 'unsigned' || Math.abs(value) < 0.005) return '';
	return value > 0 ? '+' : '−';
}

/** "− 12.50 €" in the user's number format. Without a currency code, no currency is shown. */
export function amountText(value: number, currency?: string, tone: Tone = 'unsigned'): string {
	const format = page.data.settings?.value_format.value ?? 'comma_dot';
	const symbol = page.data.currencies?.find(({ code }) => code === currency)?.symbol ?? currency;
	return [amountSign(value, tone), formatAmount(value, format), symbol]
		.filter(Boolean)
		.join('\u00a0');
}
