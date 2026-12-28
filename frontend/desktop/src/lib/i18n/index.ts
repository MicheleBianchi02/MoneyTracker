import { fromIsoDate, toIsoDate, type ReportCategory } from '@moneytracker/core';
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

/** "Sunday 27 December 2026", for tooltips. */
export function formatFullDate(iso: string): string {
	return fromIsoDate(iso).toLocaleDateString(locale, {
		weekday: 'long',
		day: 'numeric',
		month: 'long',
		year: 'numeric'
	});
}

/** "Sun", or "Today" and "Yesterday". For places that show the day's number too. */
export function weekday(iso: string): string {
	const name = formatDay(iso);
	return name === t.common.today || name === t.common.yesterday
		? name
		: fromIsoDate(iso).toLocaleDateString(locale, { weekday: 'short' });
}

export function monthName(month: number, style: 'narrow' | 'short' | 'long'): string {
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

/** A part of a total, from 0 to 1: "34%", or "<1%" instead of a misleading "0%". */
export function formatShare(share: number): string {
	const percent = (value: number) => value.toLocaleString(locale, { style: 'percent' });
	return share > 0 && share < 0.005 ? `<${percent(0.01)}` : percent(share);
}

/** "Food" or "Food · Market" */
export const formatCategory = ({ primary, secondary }: ReportCategory) =>
	secondary === undefined
		? primary
		: t.reports.subcategory(primary, secondary ?? t.reports.noSubcategory);
