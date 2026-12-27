// Keeps the app's own files on the phone, so that it opens also when the server is off
// and can say so. Never anything from /api/: that is one user's financial data, and the
// next user of the phone could see it.
import { dev, version } from '$app/env';
import { assets, immutable } from '$app/manifest';
import { self } from '$app/service-worker';

const CACHE = `mt-${version}`;
/** The one page of the app: every address starts from it. */
const PAGE = '/';
/** A server that is off may not refuse the connection, but simply never answer. */
const PAGE_TIMEOUT = 4000;

const files = new Set(
	[...immutable, ...assets].map(({ path }) => new URL(path, self.location.origin).pathname)
);

async function install() {
	const cache = await caches.open(CACHE);
	await cache.addAll([new Request(PAGE, { cache: 'reload' }), ...files]);
}

async function deleteOldCaches() {
	const names = await caches.keys();
	await Promise.all(names.filter((name) => name !== CACHE).map((name) => caches.delete(name)));
}

/**
 * ignoreVary: servers mark files with "Vary: Origin", and a script is requested with
 * another origin header than when it was saved. It would never be found.
 */
async function getSaved(path: string) {
	const cache = await caches.open(CACHE);
	return cache.match(path, { ignoreVary: true });
}

async function getFile(request: Request) {
	return (await getSaved(new URL(request.url).pathname)) ?? fetch(request);
}

/** The server's page first, so that a new version of the app shows at once. */
async function getPage(request: Request) {
	try {
		const response = await fetch(request, { signal: AbortSignal.timeout(PAGE_TIMEOUT) });
		if (response.status < 500) return response;
	} catch {
		// The server is off or out of reach.
	}
	return (await getSaved(PAGE)) ?? Response.error();
}

// While developing, files change all the time: nothing is kept.
if (!dev) {
	self.addEventListener('install', (event) => event.waitUntil(install()));
	self.addEventListener('activate', (event) => event.waitUntil(deleteOldCaches()));
	self.addEventListener('fetch', (event) => {
		const { request } = event;
		const { origin, pathname } = new URL(request.url);
		// Whatever is not answered here goes to the network as if this file didn't exist.
		if (pathname.startsWith('/api/')) return;
		if (request.method !== 'GET' || origin !== self.location.origin) return;
		if (files.has(pathname)) event.respondWith(getFile(request));
		else if (request.mode === 'navigate') event.respondWith(getPage(request));
	});
}
