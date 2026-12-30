import { redirect } from '@sveltejs/kit';
import { isAndroidApp, getServer } from '#lib/server-address.ts';
import type { LayoutLoad } from './$types';

// The app runs only in the browser; there is no server to render it.
export const ssr = false;

export const load: LayoutLoad = ({ untrack, url }) => {
	// Not tracked: the address can only be missing when the app starts.
	const isHere = untrack(() => url.pathname) === '/server';
	if (isAndroidApp && !getServer() && !isHere) redirect(307, '/server');
};
