// What Reports shows, and how it is written in its address.
import { isSameCategory, type ReportCategory, type TransactionType } from '@moneytracker/core';

export type ReportType = TransactionType | 'both';
export type ReportView = 'months' | 'years';

export type ReportChoice = {
	type: ReportType;
	view: ReportView;
	/** Only if it isn't the main one. */
	currency?: string;
	/** Only used by the view with months. */
	year: number;
	month?: number;
	/** The only one in the bars. Not together with the type "both". */
	category?: ReportCategory;
	/** Next to category, in the view with years. */
	compared?: ReportCategory;
};

type Params = { get(name: string): string | null };

/** What needs a new request when it changes. */
export function parseReportRequest(params: Params): Pick<ReportChoice, 'type' | 'view' | 'year'> {
	const type = params.get('type');
	const year = params.get('year') ?? '';
	return {
		type: type === 'income' || type === 'both' ? type : 'expense',
		view: params.get('view') === 'years' ? 'years' : 'months',
		year: /^[1-9]\d{3}$/.test(year) ? Number(year) : new Date().getFullYear()
	};
}

/** What only changes how the answer is shown. */
export function parseReportFocus(params: Params) {
	const month = Number(params.get('month') ?? '');
	/** An empty secondary means none. */
	const category = (first: string, second: string): ReportCategory | undefined => {
		const primary = params.get(first);
		const secondary = params.get(second);
		if (!primary) return undefined;
		return secondary === null ? { primary } : { primary, secondary: secondary || null };
	};
	return {
		month: Number.isInteger(month) && month >= 1 && month <= 12 ? month : undefined,
		category: category('primary', 'secondary'),
		compared: category('primary2', 'secondary2')
	};
}

/** The query, without "?". Usual values are left out. */
export function reportQuery(choice: ReportChoice): string {
	const { type, view, currency, year, month, category, compared } = choice;
	const params = new URLSearchParams();
	const setCategory = (first: string, second: string, value: ReportCategory) => {
		params.set(first, value.primary);
		if (value.secondary !== undefined) params.set(second, value.secondary ?? '');
	};
	if (type !== 'expense') params.set('type', type);
	if (view === 'years') params.set('view', view);
	if (year !== new Date().getFullYear()) params.set('year', String(year));
	if (view === 'months' && month) params.set('month', String(month));
	if (type !== 'both' && category) {
		setCategory('primary', 'secondary', category);
		if (view === 'years' && compared && !isSameCategory(category, compared)) {
			setCategory('primary2', 'secondary2', compared);
		}
	}
	if (currency) params.set('currency', currency);
	return params.toString();
}
