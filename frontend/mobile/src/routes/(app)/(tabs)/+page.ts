import {
	addMonths,
	categoryTotals,
	cumulativeByDay,
	daysInMonth,
	mergeTransactions,
	monthRange,
	parseMonthKey
} from '@moneytracker/core';
import { api } from '#lib/api.ts';
import type { PageLoad } from './$types';

const SHOWN = 5; // rows in each section

export const load: PageLoad = async ({ parent, depends, url }) => {
	depends('app:transactions');
	const chosen = parseMonthKey(url.searchParams.get('month'));
	const today = new Date();
	const thisMonth = { year: today.getFullYear(), month: today.getMonth() + 1 };
	const month = chosen ?? thisMonth;
	const previousMonth = addMonths(month, -1);
	const { settings } = await parent();
	const currency = settings.default_currency.value;
	const range = monthRange(month.year, month.month);
	const previousRange = monthRange(previousMonth.year, previousMonth.month);

	const isThisMonth = month.year === thisMonth.year && month.month === thisMonth.month;
	const lastDay = isThisMonth ? today.getDate() : daysInMonth(month);

	const overview = Promise.all([
		api.getBalance(currency, range),
		api.getSummary(currency, 'expense', range),
		api.listTransactions({ ...range, order: 'date', orderDir: 'DESC' }),
		// In one currency, to compare and add them up. Both months at once.
		api.listConvertedValues(currency, 'expense', { begin: previousRange.begin, end: range.end })
	]).then(([balance, expenses, transactions, converted]) => {
		const rows = mergeTransactions([], transactions);
		const byId = new Map(rows.map((row) => [row.id, row]));
		return {
			income: balance.tot_income,
			expense: balance.tot_expense,
			ratesValid: balance.is_valid && expenses.is_valid && converted.isValid,
			recent: rows.slice(0, SHOWN),
			topExpenses: converted.values
				.toSorted((a, b) => b.value - a.value)
				.flatMap(({ id, value }) => {
					const transaction = byId.get(id); // missing: it is of the month before
					return transaction ? [{ transaction, value }] : [];
				})
				.slice(0, SHOWN),
			categories: categoryTotals(expenses.summary).slice(0, SHOWN),
			spending: {
				current: cumulativeByDay(converted.values, month, lastDay),
				previous: cumulativeByDay(converted.values, previousMonth, daysInMonth(previousMonth))
			}
		};
	});
	// Not awaited, so the page appears at once. It handles the error itself.
	overview.catch(() => {});
	return { month, currency, overview };
};
