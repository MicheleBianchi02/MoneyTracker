import { chosenCurrency, currencyCodes } from '#lib/currencies.ts';
import { parseReportRequest } from '#lib/report-address.ts';
import { loadReport } from '#lib/report-data.ts';
import { soon } from '#lib/soon.ts';
import type { PageLoad } from './$types';

/** Only what needs a new request is read here. For the rest see parseReportFocus. */
export const load: PageLoad = async ({ depends, parent, url }) => {
	depends('app:transactions');
	depends('app:categories');
	const request = parseReportRequest(url.searchParams);
	const { currencies, settings } = await parent();
	const codes = currencyCodes(currencies, settings);
	const chosen = chosenCurrency(codes, url.searchParams);
	const currency = chosen ?? settings.default_currency.value;
	const report = loadReport(request.type, request.view, request.year, currency);
	await soon(report);
	return { ...request, codes, currency, chosen, report };
};
