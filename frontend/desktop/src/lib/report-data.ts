import {
	summaryYears,
	yearRange,
	type CategoryRow,
	type Summary,
	type TransactionType
} from '@moneytracker/core';
import { api } from './api.ts';
import type { ReportType, ReportView } from './report-address.ts';

export type ReportData = {
	type: ReportType;
	view: ReportView;
	year: number;
	currency: string;
	/** Income or expenses, or both. */
	parts: {
		type: TransactionType;
		summary: Summary;
		/** The categories that exist, also without amounts. */
		known: CategoryRow[];
	}[];
	/** The first and the last year with an amount. */
	years: { first: number; last: number } | null;
	ratesValid: boolean;
};

export async function loadReport(
	type: ReportType,
	view: ReportView,
	year: number,
	currency: string
): Promise<ReportData> {
	const types: TransactionType[] = type === 'both' ? ['income', 'expense'] : [type];
	const range = view === 'months' ? yearRange(year) : {};
	const [categories, ...answers] = await Promise.all([
		api.listCategories(view === 'months' ? year : undefined),
		...types.map((wanted) => api.getSummary(currency, wanted, range))
	]);
	const spans = answers.flatMap(({ summary }) => summaryYears(summary) ?? []);
	return {
		type,
		view,
		year,
		currency,
		parts: answers.map(({ summary }, index) => ({
			type: types[index],
			summary,
			known: categories.filter(({ category_type }) => category_type === types[index])
		})),
		years:
			spans.length > 0
				? {
						first: Math.min(...spans.map(({ first }) => first)),
						last: Math.max(...spans.map(({ last }) => last))
					}
				: null,
		ratesValid: answers.every(({ is_valid }) => is_valid)
	};
}
