import { ApiError } from '@moneytracker/core';
import { redirect } from '@sveltejs/kit';
import { api } from '#lib/api.ts';
import { endSession, getToken } from '#lib/session.ts';
import { hasMainCurrency } from '#lib/setup.ts';
import { applyFontSize, applyTheme } from '#lib/theme.ts';
import type { LayoutLoad } from './$types';

/** Every signed-in page needs a session, and shares what is loaded here. */
export const load: LayoutLoad = async ({ depends, untrack, url }) => {
	depends('app:settings');
	if (!getToken()) redirect(307, '/login');

	let data;
	try {
		const [user, settings, currencies] = await Promise.all([
			api.getCurrentUser(),
			api.getSettings(),
			api.listCurrencies()
		]);
		applyTheme(settings.theme.value);
		applyFontSize(settings.font_size.value);
		data = { user, settings, currencies };
	} catch (error) {
		// The account was deleted elsewhere, but its token is still valid.
		if (error instanceof ApiError && error.code === 'USER_NOT_FOUND') endSession('expired');
		// The page is about to reload on the login screen: show no error meanwhile.
		if (!getToken()) return new Promise<never>(() => {});
		throw error;
	}
	// Not tracked: this must not load again at every change of screen.
	const isSetup = untrack(() => url.pathname) === '/welcome';
	if (!isSetup && !hasMainCurrency(data.currencies, data.settings)) redirect(307, '/welcome');
	return data;
};
