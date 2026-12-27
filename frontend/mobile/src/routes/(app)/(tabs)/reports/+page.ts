import { summaryYears, yearRange, type TransactionType } from '@moneytracker/core';
import { api } from '#lib/api.ts';
import { currencyCodes } from '#lib/converted.ts';
import type { ReportChoice } from '#lib/report-address.ts';
import { reportMemory } from '#lib/report-memory.ts';
import type { PageLoad } from './$types';

/** Only what needs a new request is read here. For the rest see parseReportChoice. */
export const load: PageLoad = async ({ depends, parent, url }) => {
	depends('app:transactions');
	const view: ReportChoice['view'] = url.searchParams.get('view') === 'years' ? 'years' : 'year';
	const text = url.searchParams.get('year') ?? '';
	const year = /^\d{4}$/.test(text) ? Number(text) : new Date().getFullYear();
	const type: TransactionType = url.searchParams.get('type') === 'income' ? 'income' : 'expense';
	const wanted = url.searchParams.get('currency');
	const { currencies, settings } = await parent();
	const codes = currencyCodes(currencies, settings);
	/** Only if it isn't the default one. */
	const chosenCurrency = codes.slice(1).find((code) => code === wanted);
	const currency = chosenCurrency ?? settings.default_currency.value;

	const report = api
		.getSummary(currency, type, view === 'years' ? {} : yearRange(year))
		.then(({ summary, is_valid }) => ({
			summary,
			years: summaryYears(summary),
			ratesValid: is_valid
		}));
	report.catch(() => {}); // the page shows the error itself

	const page = { view, year, type, codes, currency, chosenCurrency };
	const comingBack = reportMemory.leaving;
	reportMemory.leaving = false;
	// The old scroll position can be restored only if everything is there at once.
	if (comingBack) {
		try {
			return { ...page, report: await report };
		} catch {
			// Falls through: same failed promise, same error on the page.
		}
	}
	return { ...page, report };
};
