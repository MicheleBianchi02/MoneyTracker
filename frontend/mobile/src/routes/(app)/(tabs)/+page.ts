import {
	addMonths,
	categoryTotals,
	cumulativeExpenses,
	daysInMonth,
	mergeTransactions,
	monthRange,
	parseMonthKey
} from '@moneytracker/core';
import { api } from '#lib/api.ts';
import { currencyCodes, type Money } from '#lib/converted.ts';
import type { PageLoad } from './$types';

const SHOWN = 5; // rows in each section
let lastCurrency: string | undefined;

export const load: PageLoad = async ({ parent, depends, url }) => {
	depends('app:transactions');
	depends('app:categories');
	const chosen = parseMonthKey(url.searchParams.get('month'));
	const today = new Date();
	const thisMonth = { year: today.getFullYear(), month: today.getMonth() + 1 };
	const month = chosen ?? thisMonth;
	const previousMonth = addMonths(month, -1);
	const { currencies, settings } = await parent();
	const codes = currencyCodes(currencies, settings);
	const wanted = url.searchParams.get('currency');
	/** Only if it isn't the default one. */
	const chosenCurrency = codes.slice(1).find((code) => code === wanted);
	const currency = chosenCurrency ?? settings.default_currency.value;
	const range = monthRange(month.year, month.month);
	const previousRange = monthRange(previousMonth.year, previousMonth.month);

	const isThisMonth = month.year === thisMonth.year && month.month === thisMonth.month;
	const lastDay = isThisMonth ? today.getDate() : daysInMonth(month);

	const overview = Promise.all([
		api.getBalance(currency, range),
		api.getSummary(currency, 'expense', range),
		api.listTransactions({ ...range, order: 'date', orderDir: 'DESC' }),
		// In one currency, to compare and add them up. Both months at once.
		api.listConvertedValues(currency, { begin: previousRange.begin, end: range.end })
	]).then(([balance, expenses, transactions, converted]) => {
		const rows = mergeTransactions([], transactions);
		const byId = new Map(rows.map((row) => [row.id, row]));
		const amounts = new Map<number, Money>(
			converted.values.map(({ id, value }) => [id, { value, currency }])
		);
		return {
			income: balance.tot_income,
			expense: balance.tot_expense,
			ratesValid: balance.is_valid && expenses.is_valid && converted.isValid,
			recent: rows.slice(0, SHOWN),
			amounts,
			topExpenses: converted.values
				.filter(({ type }) => type === 'expense')
				.toSorted((a, b) => b.value - a.value)
				.flatMap(({ id, value }) => {
					const transaction = byId.get(id); // missing: it is of the month before
					return transaction ? [{ transaction, value }] : [];
				})
				.slice(0, SHOWN),
			categories: categoryTotals(expenses.summary).slice(0, SHOWN),
			spending: {
				current: cumulativeExpenses(converted.values, month, lastDay),
				previous: cumulativeExpenses(converted.values, previousMonth, daysInMonth(previousMonth))
			}
		};
	});
	// Not awaited, so the page appears at once. It handles the error itself.
	overview.catch(() => {});
	const needsCategories =
		month.year === thisMonth.year
			? api.listCategories(month.year).then(
					(rows) => rows.length === 0,
					() => false // only a suggestion: the rest of the page shows the errors
				)
			: false;

	const page = { needsCategories, month, codes, currency, chosenCurrency };
	// Changing the currency keeps the old amounts, and the choice in focus, until the new
	// ones arrive.
	const switching = lastCurrency !== undefined && lastCurrency !== currency;
	lastCurrency = currency;
	if (switching) {
		try {
			return { ...page, overview: await overview };
		} catch {
			// Falls through: same failed promise, same error on the page.
		}
	}
	return { ...page, overview };
};
