import { categoryTotals, mergeTransactions, monthRange, parseMonthKey } from '@moneytracker/core';
import { api } from '#lib/api.ts';
import type { PageLoad } from './$types';

const TOP_EXPENSES = 5;
const RECENT = 5;
/**
 * More than are shown: the backend gives transactions of the same day no fixed order,
 * so asking for exactly 5 could miss the one just added.
 */
const RECENT_REQUESTED = 50;

export const load: PageLoad = async ({ parent, depends, url }) => {
	depends('app:transactions');
	const chosen = parseMonthKey(url.searchParams.get('month'));
	const today = new Date();
	const month = chosen ?? { year: today.getFullYear(), month: today.getMonth() + 1 };
	const { settings } = await parent();
	const currency = settings.default_currency.value;
	const range = monthRange(month.year, month.month);

	const overview = Promise.all([
		api.getBalance(currency, range),
		api.getSummary(currency, 'expense', range),
		api.listTransactions({
			...range,
			order: 'date',
			orderDir: 'DESC',
			limit: RECENT_REQUESTED
		})
	]).then(([balance, expenses, transactions]) => ({
		income: balance.tot_income,
		expense: balance.tot_expense,
		ratesValid: balance.is_valid && expenses.is_valid,
		topExpenses: categoryTotals(expenses.summary).slice(0, TOP_EXPENSES),
		recent: mergeTransactions([], transactions).slice(0, RECENT)
	}));
	// Not awaited, so the page appears at once. It handles the error itself.
	overview.catch(() => {});
	return { month, currency, overview };
};
