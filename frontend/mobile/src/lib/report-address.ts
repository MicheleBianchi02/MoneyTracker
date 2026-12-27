// What Reports shows, and how it is written in its address.
import { isSameCategory, type ReportCategory, type TransactionType } from '@moneytracker/core';

export type ReportChoice = {
	view: 'year' | 'years';
	type: TransactionType;
	/** Only if it isn't the default one. */
	currency?: string;
	/** Of the chart. The table shows all of them. */
	category?: ReportCategory;

	/** For one year. */
	year: number;
	month?: number;

	/** For all years. Left out: from the first one, to the last one. */
	from?: number;
	to?: number;
	compared?: ReportCategory;
};

type Params = { get(name: string): string | null };

/** What can be changed without asking the backend again. The rest is read by load. */
export function parseReportChoice(params: Params) {
	const whole = (name: string, lowest: number, highest: number) => {
		const value = Number(params.get(name) ?? '');
		return Number.isInteger(value) && value >= lowest && value <= highest ? value : undefined;
	};
	/** An empty secondary means none. */
	const category = (first: string, second: string): ReportCategory | undefined => {
		const primary = params.get(first);
		const secondary = params.get(second);
		if (!primary) return undefined;
		return secondary === null ? { primary } : { primary, secondary: secondary || null };
	};
	return {
		month: whole('month', 1, 12),
		from: whole('from', 1, 9999),
		to: whole('to', 1, 9999),
		category: category('primary', 'secondary'),
		compared: category('primary2', 'secondary2')
	};
}

/**
 * The query, without "?". The current year is left out like every usual value: writing
 * it at the first tap would look like a change to load, which would ask again.
 */
export function reportQuery(choice: ReportChoice): string {
	const { view, type, currency, category, compared } = choice;
	const params = new URLSearchParams();
	const set = (name: string, value: string | number | undefined) => {
		if (value !== undefined) params.set(name, String(value));
	};
	const setCategory = (first: string, second: string, value: ReportCategory) => {
		set(first, value.primary);
		if (value.secondary !== undefined) set(second, value.secondary ?? '');
	};
	if (view === 'years') {
		set('view', view);
		set('from', choice.from);
		set('to', choice.to);
	} else {
		if (choice.year !== new Date().getFullYear()) set('year', choice.year);
		set('month', choice.month);
	}
	if (type === 'income') set('type', type);
	if (category) setCategory('primary', 'secondary', category);
	if (view === 'years' && category && compared && !isSameCategory(category, compared)) {
		setCategory('primary2', 'secondary2', compared);
	}
	set('currency', currency);
	return params.toString();
}
