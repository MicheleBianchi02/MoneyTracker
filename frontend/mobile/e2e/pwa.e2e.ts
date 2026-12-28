import { balance, expect, openApp, test, type Page } from './fixtures.ts';

test.use({ serviceWorkers: 'allow' });

const workerReady = (page: Page) =>
	page.evaluate(async () => {
		await navigator.serviceWorker.ready;
		if (!navigator.serviceWorker.controller) location.reload();
	});

test('Chrome finds everything it needs to install the app', async ({ page }) => {
	await page.goto('/login');
	const client = await page.context().newCDPSession(page);
	const { installabilityErrors } = await client.send('Page.getInstallabilityErrors');
	// Every test runs in a private window, where nothing can be installed.
	const problems = installabilityErrors.filter(({ errorId }) => errorId !== 'in-incognito');
	expect(problems).toEqual([]);

	const { data, errors } = await client.send('Page.getAppManifest');
	expect(errors).toEqual([]);
	type Icon = { src: string; sizes: string; purpose?: string };
	type Manifest = { display: string; icons: Icon[]; theme_color?: string };
	const manifest = JSON.parse(data ?? '') as Manifest;
	// Chrome would use it for the phone's bottom bar, in the light and in the dark theme.
	expect(manifest.theme_color).toBeUndefined();
	expect(manifest.display).toBe('standalone');
	expect(manifest.icons.some(({ purpose }) => purpose === 'maskable')).toBe(true);
	for (const { src, sizes } of manifest.icons) {
		const size = await page.evaluate(async (url) => {
			const image = new Image();
			image.src = url;
			await image.decode();
			return `${image.naturalWidth}x${image.naturalHeight}`;
		}, src);
		expect(size, src).toBe(sizes);
	}
});

test('the phone keeps the files of the app, but no user data', async ({
	page,
	account,
	backend
}) => {
	await backend.add([{ name: 'Secret gift' }]);
	await openApp(page, account);
	await workerReady(page);
	for (const name of ['Transactions', 'Reports', 'Settings', 'Home']) {
		await page.getByRole('link', { name, exact: true }).click();
		await expect(page.getByRole('main').getByText(/./).first()).toBeVisible();
	}
	await expect(balance(page)).toBeVisible();

	const kept = await page.evaluate(async () => {
		const found: { path: string; text: string }[] = [];
		for (const name of await caches.keys()) {
			const cache = await caches.open(name);
			for (const request of await cache.keys()) {
				const response = await cache.match(request);
				found.push({
					path: new URL(request.url).pathname,
					text: (await response?.text()) ?? ''
				});
			}
		}
		return found;
	});
	const paths = kept.map(({ path }) => path);
	expect(paths).toContain('/');
	expect(paths.some((path) => path.endsWith('.js'))).toBe(true);
	expect(paths.filter((path) => path.startsWith('/api'))).toEqual([]);
	for (const secret of ['Secret gift', account.username, account.token]) {
		expect(kept.filter(({ text }) => text.includes(secret))).toEqual([]);
	}
});

test('with the server off, the app opens and says so', async ({ page, account }) => {
	await openApp(page, account);
	await workerReady(page);
	await expect(balance(page)).toBeVisible();
	// The browser's ordinary cache would hide files that the service worker can't find.
	const client = await page.context().newCDPSession(page);
	await client.send('Network.clearBrowserCache');
	await page.context().setOffline(true);
	for (const path of ['/', '/transactions', '/reports?view=years']) {
		await page.goto(path);
		await expect(page.getByRole('alert')).toContainText("Can't reach the server.");
	}
	await page.context().setOffline(false);
	await page.getByRole('button', { name: 'Try again' }).click();
	await expect(page.getByRole('heading', { name: 'Reports' })).toBeVisible();
	await expect(page.getByRole('alert')).toHaveCount(0);
});

test('the status bar has the colour of the theme', async ({ page, account }) => {
	/** What Chrome uses: the first one that applies. */
	const bar = () =>
		page.evaluate(
			() =>
				[...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')].find(
					({ media }) => matchMedia(media).matches
				)?.content
		);
	await page.emulateMedia({ colorScheme: 'dark' });
	await openApp(page, account);
	expect(await bar()).toBe('#0f1117');
	await page.getByRole('link', { name: 'Settings' }).click();
	await page.getByText('Light', { exact: true }).click();
	await expect.poll(bar).toBe('#f4f5fa');
	await page.reload({ waitUntil: 'commit' });
	await expect.poll(bar).toBe('#f4f5fa');
	await page.getByText('System', { exact: true }).click();
	await expect.poll(bar).toBe('#0f1117');
});
