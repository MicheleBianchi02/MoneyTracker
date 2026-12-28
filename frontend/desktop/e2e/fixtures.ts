import { test as base, expect, type APIRequestContext, type Page } from '@playwright/test';

export { expect, type Page };
export const PASSWORD = 'e2e-password';

let counter = 0;

type Account = { username: string; token: string };

export type Row = {
	id: number;
	tr_date: string;
	tr_type: 'income' | 'expense';
	primary: string;
	secondary: string | null;
	name: string;
	value: number;
	currency: string;
	description: string;
};

/** Prepares and inspects an account's data, without going through the app. */
export class Backend {
	constructor(
		private request: APIRequestContext,
		private token: string
	) {}

	async call<T>(method: 'GET' | 'POST' | 'DELETE', path: string, data?: unknown): Promise<T> {
		const response = await this.request.fetch(`/api${path}`, {
			method,
			headers: {
				Authorization: `Bearer ${this.token}`,
				...(data === undefined ? {} : { 'Content-Type': 'application/json' })
			},
			data: data === undefined ? undefined : JSON.stringify(data)
		});
		expect(response.ok(), `${method} ${path}`).toBe(true);
		const text = await response.text();
		return (text ? JSON.parse(text) : undefined) as T;
	}

	/** names: "Food" or "Food/Market". */
	categories(year: number, type: 'income' | 'expense', names: string[]) {
		const rows = names.map((name) => {
			const [primary, secondary = null] = name.split('/');
			return { year, category_type: type, primary, secondary };
		});
		return this.call('POST', '/categories/', rows);
	}

	add(rows: Partial<Row>[]) {
		const row = {
			tr_date: today(),
			tr_type: 'expense',
			primary: 'Food',
			secondary: null,
			name: 'Lunch',
			value: 10,
			currency: 'EUR',
			description: ''
		};
		return this.call(
			'POST',
			'/transactions/',
			rows.map((change) => ({ ...row, ...change }))
		);
	}

	/** "expense Food/Market" */
	async categoryNames(year: number): Promise<string[]> {
		type Category = { category_type: string; primary: string; secondary: string | null };
		const rows = await this.call<Category[]>('GET', `/categories/?year=${year}`);
		return rows
			.map((row) => [row.primary, row.secondary].filter(Boolean).join('/'))
			.map((name, index) => `${rows[index]?.category_type} ${name}`)
			.sort();
	}

	async rows(): Promise<Row[]> {
		return (await this.call<{ transactions: Row[] }>('GET', '/transactions/')).transactions;
	}
}

const pad = (value: number) => String(value).padStart(2, '0');
export const YEAR = new Date().getFullYear();
export function today() {
	const now = new Date();
	return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

type Fixtures = {
	/** The account's data. Starts with EUR, USD and a few categories for two years. */
	backend: Backend;
	/** A username that no other test uses. The account, if created, is deleted afterwards. */
	username: string;
	/** An existing account with EUR and no categories, not logged in in the browser. */
	account: Account;
};

export const test = base.extend<Fixtures>({
	username: async ({ request }, use) => {
		const username = `e2e-${Date.now()}-${process.pid}-${counter++}`;
		await use(username);
		const login = await request.post('/api/token', { form: { username, password: PASSWORD } });
		if (!login.ok()) return; // the test never created it
		const { access_token } = (await login.json()) as { access_token: string };
		await request.delete('/api/users/', {
			headers: { Authorization: `Bearer ${access_token}` },
			data: { current_password: PASSWORD }
		});
	},

	account: async ({ request, username }, use) => {
		const response = await request.post('/api/users/', { data: { username, password: PASSWORD } });
		expect(response.ok()).toBe(true);
		const { access_token } = (await response.json()) as { access_token: string };
		// Without a currency, the app would open the first-time setup.
		await new Backend(request, access_token).call('POST', '/settings/currencies/', 'EUR');
		await use({ username, token: access_token });
	},

	backend: async ({ request, account }, use) => {
		const backend = new Backend(request, account.token);
		await backend.call('POST', '/settings/currencies/', 'USD');
		await backend.categories(YEAR, 'expense', ['Food/Market', 'Food/Bar', 'Home/Rent', 'Health']);
		await backend.categories(YEAR, 'income', ['Salary']);
		await backend.categories(YEAR - 1, 'expense', ['Food/Bar', 'Old']);
		await use(backend);
	}
});

export async function logIn(page: Page, username: string, password = PASSWORD) {
	await page.goto('/login');
	await page.getByLabel('Username').fill(username);
	await page.getByLabel('Password', { exact: true }).fill(password);
	await page.getByRole('button', { name: 'Log in' }).click();
}

/** Opens a page of the app with a session, without going through the login form. */
export async function openApp(page: Page, { token }: Account, path = '/') {
	await page.goto('/login');
	await page.evaluate((value) => localStorage.setItem('mt-token', value), token);
	await page.goto(path);
	await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
}

export const panel = (page: Page) => page.getByRole('complementary');
export const main = (page: Page) => page.getByRole('main');
/** The transactions on screen, in order. */
export const rows = (page: Page) => main(page).locator('[data-transaction]');
