// The address of the user's own server, for apps that are not opened from it.
import { ApiError, createClient } from './api/client.ts';

export type ServerAddress = { address: string } | { problem: 'invalid' | 'insecure' };

/**
 * Accepts what a user may type, like "home.example.ts.net" or "https://example.com/money/".
 * Without encryption anyone on the network could read the password, so http is only for
 * a server on this same device.
 */
export function parseServerAddress(text: string): ServerAddress {
	const typed = text.trim();
	const url = URL.parse(/^[a-z][a-z\d+.-]*:\/\//i.test(typed) ? typed : `https://${typed}`);
	if (!url || /\s/.test(typed) || url.username || url.password) return { problem: 'invalid' };
	if (url.protocol === 'http:') {
		if (!['localhost', '127.0.0.1'].includes(url.hostname)) return { problem: 'insecure' };
	} else if (url.protocol !== 'https:') return { problem: 'invalid' };
	return { address: url.origin + url.pathname.replace(/\/+$/, '') };
}

/** Throws an ApiError if no MoneyTracker server answers at this address. */
export async function checkServer(address: string, doFetch?: typeof fetch): Promise<void> {
	const request = createClient({
		baseUrl: `${address}/api`,
		getToken: () => null,
		onUnauthorized: () => {},
		fetch: doFetch
	});
	let info;
	try {
		info = await request<{ app?: string } | null>('GET', '/version', { timeoutMs: 10_000 });
	} catch (error) {
		// Something answered, but it doesn't know this request.
		const isOther = error instanceof ApiError && error.status >= 400 && error.status < 500;
		throw isOther ? notMoneyTracker(error.status) : error;
	}
	if (info?.app !== 'MoneyTracker') throw notMoneyTracker(200);
}

const notMoneyTracker = (status: number) =>
	new ApiError(status, 'NOT_MONEYTRACKER', 'Another program answered');
