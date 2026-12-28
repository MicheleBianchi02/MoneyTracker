import { redirect } from '@sveltejs/kit';
import { api } from '#lib/api.ts';
import { hasMainCurrency } from '#lib/setup.ts';
import type { PageLoad } from './$types';

/** First the main currency, then the categories. Continues from what is missing. */
export const load: PageLoad = async ({ parent, depends }) => {
	depends('app:available');
	const { currencies, settings } = await parent();
	const year = new Date().getFullYear();
	if (!hasMainCurrency(currencies, settings)) {
		return { year, available: await api.listAvailableCurrencies() };
	}
	if ((await api.listCategories(year)).length > 0) redirect(307, '/');
	return { year, available: null };
};
