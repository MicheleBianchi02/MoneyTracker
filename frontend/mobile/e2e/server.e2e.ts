// The Android app, which must be told where its server is.
import { balance, expect, logIn, test as base, type Page } from './fixtures.ts';

const SERVER = 'http://127.0.0.1:4173';
const UNREACHABLE = "Can't reach the server.";

/** Opens the app as Android does: from its own address, the only one the backend accepts. */
const test = base.extend({
	baseURL: 'https://localhost',
	// Chrome asks the user before a page may reach this computer.
	permissions: ['local-network-access'],
	// Prepares the accounts on the server, not at the address of the app.
	request: async ({ playwright }, use) => {
		const request = await playwright.request.newContext({ baseURL: SERVER });
		await use(request);
		await request.dispose();
	},
	page: async ({ page, request }, use) => {
		await page.addInitScript(() =>
			Object.assign(window, { Capacitor: { isNativePlatform: () => true } })
		);
		await page.route('https://localhost/**', async (route) => {
			const { pathname } = new URL(route.request().url());
			await route.fulfill({ response: await request.get(pathname) });
		});
		await use(page);
	}
});

const address = (page: Page) => page.getByLabel('Server address');
const button = (page: Page, name: string) => page.getByRole('button', { name });

async function connect(page: Page, to = SERVER) {
	await address(page).fill(to);
	await button(page, 'Connect').click();
}

/** Waits for the login page: the app reloads after connecting. */
async function connectAndLogIn(page: Page, username: string) {
	await connect(page);
	await expect(page).toHaveURL('/login');
	await logIn(page, username);
	await expect(balance(page)).toBeVisible();
}

const saved = (page: Page) =>
	page.evaluate(() => [localStorage.getItem('mt-server'), localStorage.getItem('mt-token')]);

test('the first start asks for the server, and then uses it', async ({ page, account }) => {
	await page.goto('/');
	await expect(page).toHaveURL('/server');
	await expect(button(page, 'Cancel')).toHaveCount(0);

	await button(page, 'Connect').click();
	await expect(page.getByText('Enter the address of your server.')).toBeVisible();
	await expect(address(page)).toBeFocused();
	await connect(page, 'http://192.168.1.20:47613');
	await expect(page.getByText('This address is not encrypted.')).toBeVisible();

	const requests: string[] = [];
	page.on('request', (request) => {
		if (new URL(request.url()).pathname.startsWith('/api/')) requests.push(request.url());
	});
	await connect(page, `${SERVER}/`);
	await expect(page).toHaveURL('/login');
	await expect(page.getByText(SERVER)).toBeVisible();
	await logIn(page, account.username);
	await expect(balance(page)).toBeVisible();
	expect(requests.length).toBeGreaterThan(3);
	expect(requests.filter((url) => !url.startsWith(`${SERVER}/api/`))).toEqual([]);

	await page.reload();
	await expect(balance(page)).toBeVisible();
});

test('a wrong address or a server that is off is explained', async ({ page }) => {
	await page.goto('/');
	await page.route(`${SERVER}/**`, (route) => route.abort());
	await connect(page);
	await expect(page.getByRole('alert')).toHaveText(UNREACHABLE);
	await expect(page.getByText('check that it is on')).toBeVisible();

	await page.route(`${SERVER}/**`, (route) =>
		route.fulfill({ json: { app: 'Other' }, headers: { 'Access-Control-Allow-Origin': '*' } })
	);
	await button(page, 'Try again').click();
	await expect(page.getByRole('alert')).toHaveText(
		'There is no MoneyTracker server at this address.'
	);
	expect(await saved(page)).toEqual([null, null]);

	await page.unroute(`${SERVER}/**`);
	await button(page, 'Try again').click();
	await expect(page).toHaveURL('/login');
});

test('when the server is off at start, one can retry or change it', async ({ page, account }) => {
	await page.goto('/');
	await connectAndLogIn(page, account.username);

	await page.route(`${SERVER}/**`, (route) => route.abort());
	await page.reload();
	await expect(page.getByText(UNREACHABLE)).toBeVisible();
	await page.getByRole('link', { name: 'Change server' }).click();
	await expect(address(page)).toHaveValue(SERVER);
	await button(page, 'Cancel').click();
	await expect(page.getByText(UNREACHABLE)).toBeVisible();

	await page.unroute(`${SERVER}/**`);
	await button(page, 'Try again').click();
	await expect(balance(page)).toBeVisible();
});

test('another server never receives the login of the previous one', async ({ page, account }) => {
	const other = 'http://localhost:4173';
	await page.goto('/');
	await connectAndLogIn(page, account.username);
	await page.getByRole('link', { name: 'Settings' }).click();
	await page.getByRole('link', { name: 'Change server' }).click();
	await expect(page.getByText('logs you out')).toBeVisible();

	// The same server again: nothing changes.
	await button(page, 'Connect').click();
	await expect(balance(page)).toBeVisible();

	await page.getByRole('link', { name: 'Settings' }).click();
	await page.getByRole('link', { name: 'Change server' }).click();
	const logins: string[] = [];
	page.on('request', (request) => {
		const login = request.headers()['authorization'];
		if (login && request.url().startsWith(other)) logins.push(request.url());
	});
	await connect(page, other);
	await expect(page).toHaveURL('/login');
	await expect(page.getByText(other)).toBeVisible();
	expect(await saved(page)).toEqual([other, null]);
	expect(logins).toEqual([]);
});

base('in a browser there is no server to choose', async ({ page, account }) => {
	await page.goto('/');
	await expect(page).toHaveURL('/login');
	await expect(page.getByText('Change server')).toHaveCount(0);
	await logIn(page, account.username);
	await page.getByRole('link', { name: 'Settings' }).click();
	await expect(page.getByRole('button', { name: 'Log out' })).toBeVisible();
	await expect(page.getByText('Change server')).toHaveCount(0);
});
