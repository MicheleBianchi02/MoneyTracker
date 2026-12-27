import { monthRange } from '@moneytracker/core';
import { api } from '#lib/api.ts';
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ parent, depends }) => {
	depends('app:transactions');
	const { settings } = await parent();
	const today = new Date();
	const [year, month] = [today.getFullYear(), today.getMonth() + 1];
	const balance = api.getBalance(settings.default_currency.value, monthRange(year, month));
	// Not awaited, so the page appears at once. It handles the error itself.
	balance.catch(() => {});
	return { year, month, balance };
};
