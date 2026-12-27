import { expect, test, type Page } from '@playwright/test';

// Needs the demo user: frontend/scripts/seed-demo.py
async function logIn(page: Page, password: string) {
	await page.goto('/');
	await page.getByLabel('Username').fill('demo');
	await page.getByLabel('Password').fill(password);
	await page.getByRole('button', { name: 'Show balance' }).click();
}

test('logs in through the proxy and shows the balance', async ({ page }) => {
	await logIn(page, 'demo-pass');
	await expect(page.getByText('Balance this month')).toBeVisible();
	await expect(page.locator('dd').first()).toHaveText(/^[+−] [\d,]+\.\d{2} EUR$/);
});

test('explains a wrong password', async ({ page }) => {
	await logIn(page, 'wrong');
	await expect(page.getByRole('alert')).toHaveText('Wrong username or password.');
});

test('explains when the backend is off', async ({ page }) => {
	// The same answer that the Vite proxy gives when nothing listens on port 8000.
	await page.route('/api/**', (route) => route.fulfill({ status: 502, body: '' }));
	await logIn(page, 'demo-pass');
	await expect(page.getByRole('alert')).toHaveText("Can't reach the server.");
});
