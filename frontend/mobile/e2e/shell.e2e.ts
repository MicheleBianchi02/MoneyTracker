import { balance, expect, openApp, test, today, type Page } from './fixtures.ts';

const background = (page: Page) =>
	page.evaluate(() => getComputedStyle(document.body).backgroundColor);
const LIGHT = 'rgb(244, 245, 250)';
const DARK = 'rgb(15, 17, 23)';

test.beforeEach(async ({ page, account }) => {
	await openApp(page, account);
});

test('the bottom bar leads to every screen and marks the current one', async ({ page }) => {
	for (const name of ['Transactions', 'Reports', 'Settings', 'Home']) {
		const tab = page.getByRole('link', { name, exact: true });
		await tab.click();
		await expect(tab).toHaveAttribute('aria-current', 'page');
	}
	await page.getByRole('link', { name: 'Add transaction' }).click();
	await expect(page.getByRole('navigation')).toHaveCount(0);
	await page.getByRole('button', { name: 'Close' }).click();
	await expect(balance(page)).toBeVisible();
});

test('the theme follows the phone, or the choice, also after a reload', async ({ page }) => {
	await page.emulateMedia({ colorScheme: 'dark' });
	expect(await background(page)).toBe(DARK);
	await page.emulateMedia({ colorScheme: 'light' });
	expect(await background(page)).toBe(LIGHT);

	await page.getByRole('link', { name: 'Settings' }).click();
	await page.getByText('Dark').click();
	await expect.poll(() => background(page)).toBe(DARK);
	await expect(page.getByRole('radio', { name: 'Dark' })).toBeChecked();
	await page.reload();
	await expect(page.getByRole('radio', { name: 'Dark' })).toBeChecked();
	expect(await background(page)).toBe(DARK);
});

test('a theme that cannot be saved is undone', async ({ page }) => {
	await page.emulateMedia({ colorScheme: 'light' });
	await page.getByRole('link', { name: 'Settings' }).click();
	await page.route('/api/settings/', (route) => route.fulfill({ status: 502, body: '' }));
	await page.getByText('Dark').click();
	await expect(page.getByRole('alert')).toHaveText("Can't reach the server.");
	await expect(page.getByRole('radio', { name: 'System' })).toBeChecked();
	expect(await background(page)).toBe(LIGHT);
});

test('without the backend there is an explanation and a retry', async ({ page }) => {
	await page.route('/api/**', (route) => route.fulfill({ status: 502, body: '' }));
	await page.reload();
	await expect(page.getByRole('alert')).toContainText("Can't reach the server.");
	await page.unroute('/api/**');
	await page.getByRole('button', { name: 'Try again' }).click();
	await expect(balance(page)).toBeVisible();

	// Only the balance fails: the rest of the page keeps working.
	await page.route('/api/transactions/**', (route) => route.fulfill({ status: 502, body: '' }));
	await page.reload();
	await expect(page.getByRole('alert')).toContainText("Can't reach the server.");
	await expect(page.getByRole('navigation')).toBeVisible();
	await page.unroute('/api/transactions/**');
	await page.getByRole('button', { name: 'Try again' }).click();
	await expect(balance(page)).toBeVisible();
});

test('with reduced motion a change shows at once, not a frame later', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	const settings = page.getByRole('link', { name: 'Settings' });
	await settings.click();
	await expect(settings).toHaveAttribute('aria-current', 'page');
	const running = await page.evaluate(() => {
		const link = document.querySelector('nav a')!;
		link.className = 'text-expense';
		void getComputedStyle(link).color; // makes the browser apply it
		return document.getAnimations().length;
	});
	expect(running).toBe(0);
});

test('an unknown address offers the way home', async ({ page }) => {
	await page.goto('/nope');
	await expect(page.getByText('Page not found')).toBeVisible();
	await page.getByRole('button', { name: 'Go to Home' }).click();
	await expect(balance(page)).toBeVisible();
});

test('nothing is wider than a small phone', async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 640 });
	for (const path of ['/', '/transactions', '/reports', '/settings', '/transactions/new']) {
		await page.goto(path);
		await expect(page.locator('h1')).toBeVisible();
		const { scroll, client } = await page.evaluate(() => ({
			scroll: document.documentElement.scrollWidth,
			client: document.documentElement.clientWidth
		}));
		expect(scroll, path).toBeLessThanOrEqual(client);
		for (const link of await page.getByRole('navigation').getByRole('link').all()) {
			expect(await link.evaluate((el) => el.scrollWidth <= el.clientWidth), path).toBe(true);
		}
	}
});

test('with text twice as large, amounts and buttons are still complete', async ({
	page,
	backend
}) => {
	const row = { value: 12345.67, tr_date: today(), secondary: 'Market' };
	await backend.add([row, { ...row, name: 'A long name that needs several lines' }]);
	const client = await page.context().newCDPSession(page);
	await client.send('Emulation.setEmulatedOSTextScale', { scale: 2 });

	const isComplete = async () => {
		await expect(page.locator('h1')).toBeVisible();
		await page.waitForLoadState('networkidle');
		const cut = await page.evaluate(() =>
			[...document.querySelectorAll('a, button, input[inputmode=decimal], html')]
				.filter((element) => !element.closest('table')) // it scrolls sideways
				.filter((element) => element.scrollWidth > element.clientWidth + 1)
				.filter((element) => getComputedStyle(element).display !== 'inline')
				.map((element) => element.textContent)
		);
		expect(cut, page.url()).toEqual([]);
	};
	for (const path of ['/', '/transactions', '/settings', '/categories', '/transactions/new']) {
		await page.goto(path);
		await isComplete();
	}
	await page.goto('/reports');
	await page.getByRole('button', { name: /Food/ }).click();
	await isComplete();
	await page.goto('/transactions');
	await page.getByRole('link', { name: /A long name/ }).click();
	await expect(page.getByLabel('Amount')).toHaveValue('12345.67');
	await isComplete();
});
