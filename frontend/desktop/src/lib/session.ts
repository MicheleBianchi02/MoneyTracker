import { browser } from '$app/env';
import { editor } from './editor.svelte.ts';
import { forgetLastCurrency } from './last-currency.ts';

const TOKEN_KEY = 'mt-token';

let token = browser ? localStorage.getItem(TOKEN_KEY) : null;

export const getToken = () => token;

export function startSession(newToken: string) {
	token = newToken;
	localStorage.setItem(TOKEN_KEY, newToken);
}

/**
 * Reloads the page on purpose: it wipes everything held in memory, so the next
 * user can never see this one's data.
 */
export function endSession(reason?: 'expired') {
	token = null;
	localStorage.removeItem(TOKEN_KEY);
	forgetLastCurrency();
	editor.dirty = false; // or the browser would ask before leaving
	location.replace(reason ? `/login?${reason}` : '/login');
}

// Another tab logged in or out: this one must not go on with the old user.
if (browser) {
	window.addEventListener('storage', (event) => {
		if (event.key !== TOKEN_KEY || event.newValue === token) return;
		editor.dirty = false;
		location.reload();
	});
}
