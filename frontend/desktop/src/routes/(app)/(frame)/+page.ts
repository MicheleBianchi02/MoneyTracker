import {
	addMonths,
	amountsByMonth,
	categoryTotals,
	cumulativeExpenses,
	daysInMonth,
	mergeTransactions,
	monthRange,
	parseMonthKey,
	totalUntil,
	type Month,
	type TransactionType
} from '@moneytracker/core';
import { api } from '#lib/api.ts';
import { chosenCurrency, currencyCodes } from '#lib/currencies.ts';
import type { PageLoad } from './$types';

const MONTHS = 12; // in the small lines
const RECENT = 10;
const TOP = 6; // categories and biggest expenses

/** The month and what the screen says about it, all in one currency. */
async function loadOverview(month: Month, currency: string, today: Date) {
	const isThisMonth = month.year === today.getFullYear() && month.month === today.getMonth() + 1;
	const lastDay = isThisMonth ? today.getDate() : daysInMonth(month);
	const previousMonth = addMonths(month, -1);
	const previousDays = daysInMonth(previousMonth);
	const months = Array.from({ length: MONTHS }, (_, index) => addMonths(month, index - MONTHS + 1));

	const range = monthRange(month.year, month.month);
	const [first = month] = months;
	const trendRange = { begin: monthRange(first.year, first.month).begin, end: range.end };
	const [income, expense, transactions, converted] = await Promise.all([
		api.getSummary(currency, 'income', trendRange),
		api.getSummary(currency, 'expense', trendRange),
		api.listTransactions({ ...range, order: 'date', orderDir: 'DESC' }),
		// Both months at once, in one currency, to compare and add them up.
		api.listConvertedValues(currency, {
			begin: monthRange(previousMonth.year, previousMonth.month).begin,
			end: range.end
		})
	]);

	const rows = mergeTransactions([], transactions);
	const byId = new Map(rows.map((row) => [row.id, row]));
	const { values } = converted;
	const compare = (type: TransactionType) => ({
		now: totalUntil(values, type, month, lastDay),
		before: totalUntil(values, type, previousMonth, isThisMonth ? lastDay : previousDays)
	});
	const trends = {
		income: amountsByMonth(income.summary, months),
		expense: amountsByMonth(expense.summary, months)
	};

	return {
		month,
		previousMonth,
		currency,
		/** The last of the days that are compared, or null for whole months. */
		comparedDay: isThisMonth ? Math.min(lastDay, previousDays) : null,
		totals: { income: trends.income.at(-1) ?? 0, expense: trends.expense.at(-1) ?? 0 },
		compared: { income: compare('income'), expense: compare('expense') },
		months,
		trends,
		ratesValid: income.is_valid && expense.is_valid && converted.isValid,
		recent: rows.slice(0, RECENT),
		amounts: new Map(values.map(({ id, value }) => [id, { value, currency }])),
		biggest: values
			.filter(({ type }) => type === 'expense')
			.toSorted((a, b) => b.value - a.value)
			.flatMap(({ id, value }) => {
				const transaction = byId.get(id); // missing: it is of the month before
				return transaction ? [{ transaction, value }] : [];
			})
			.slice(0, TOP),
		categories: categoryTotals(expense.summary, {
			from: range.begin.slice(0, 7),
			to: range.end.slice(0, 7)
		}).slice(0, TOP),
		spending: {
			current: cumulativeExpenses(values, month, lastDay),
			previous: cumulativeExpenses(values, previousMonth, previousDays)
		}
	};
}

export const load: PageLoad = async ({ parent, depends, url }) => {
	depends('app:transactions');
	depends('app:categories');
	const today = new Date();
	const thisMonth = { year: today.getFullYear(), month: today.getMonth() + 1 };
	const month = parseMonthKey(url.searchParams.get('month')) ?? thisMonth;
	const { currencies, settings } = await parent();
	const codes = currencyCodes(currencies, settings);
	const chosen = chosenCurrency(codes, url.searchParams);
	const currency = chosen ?? settings.default_currency.value;

	const overview = loadOverview(month, currency, today);
	overview.catch(() => {}); // the page shows the error itself
	const needsCategories =
		month.year === thisMonth.year
			? api.listCategories(month.year).then(
					(rows) => rows.length === 0,
					() => false // only a suggestion: the rest of the page shows the errors
				)
			: Promise.resolve(false);
	return { month, codes, currency, chosen, overview, needsCategories };
};
