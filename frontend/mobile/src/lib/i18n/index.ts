import { fromIsoDate, toIsoDate } from '@moneytracker/core';
import { en, type Texts } from './en.ts';

export const t: Texts = en;
/** For dates and month names. */
export const locale = 'en-GB';

export function formatMonth(year: number, month: number): string {
	const date = new Date(year, month - 1);
	return date.toLocaleDateString(locale, { month: 'long', year: 'numeric' });
}

/** "Today", "Yesterday", "Fri 11 Dec" or, in another year, "Thu 11 Dec 2025". */
export function formatDay(iso: string): string {
	const now = new Date();
	if (iso === toIsoDate(now)) return t.common.today;
	const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
	if (iso === toIsoDate(yesterday)) return t.common.yesterday;
	const date = fromIsoDate(iso);
	return date
		.toLocaleDateString(locale, {
			weekday: 'short',
			day: 'numeric',
			month: 'short',
			year: date.getFullYear() === now.getFullYear() ? undefined : 'numeric'
		})
		.replace(',', '');
}

export function monthName(month: number, style: 'short' | 'long'): string {
	return new Date(2000, month - 1).toLocaleDateString(locale, { month: style });
}

/** "5 Jan 2026" */
export function formatDate(iso: string): string {
	return fromIsoDate(iso).toLocaleDateString(locale, {
		day: 'numeric',
		month: 'short',
		year: 'numeric'
	});
}

/** "1.5K", for the scale of a chart. */
export function formatCompact(value: number): string {
	return value.toLocaleString(locale, { notation: 'compact' });
}
