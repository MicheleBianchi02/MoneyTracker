import { test as base, expect, type Page } from '@playwright/test';

export { expect, type Page };
export const PASSWORD = 'e2e-password';

let counter = 0;

type Account = { username: string; token: string };

type Fixtures = {
	/** A username that no other test uses. The account, if created, is deleted afterwards. */
	username: string;
	/** An existing account, not logged in in the browser. */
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
		await use({ username, token: access_token });
	}
});

export async function logIn(page: Page, username: string, password = PASSWORD) {
	await page.goto('/login');
	await page.getByLabel('Username').fill(username);
	await page.getByLabel('Password', { exact: true }).fill(password);
	await page.getByRole('button', { name: 'Log in' }).click();
}

/** The balance card, which appears only after the backend has answered. */
export const balance = (page: Page) => page.getByRole('heading', { name: 'Balance' });
