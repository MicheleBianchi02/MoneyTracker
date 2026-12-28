import { expect, logIn, openApp, PASSWORD, test } from './fixtures.ts';

const navigation = 'Main';

test('wrong passwords are explained, the right one opens the app', async ({ page, account }) => {
	await page.goto('/reports'); // not logged in
	await expect(page).toHaveURL('/login');
	await logIn(page, account.username, 'not-the-password');
	await expect(page.getByRole('alert')).toHaveText('Wrong username or password.');
	await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
	await page.keyboard.press('Enter');
	await expect(page.getByRole('navigation', { name: navigation })).toBeVisible();
	await page.reload();
	await expect(page.getByRole('navigation', { name: navigation })).toContainText(account.username);
});

test('after logging out, nothing of the old user is left', async ({ page, account }) => {
	await openApp(page, account);
	await page.getByRole('button', { name: 'Log out' }).click();
	await expect(page).toHaveURL('/login');
	expect(await page.evaluate(() => localStorage.getItem('mt-token'))).toBeNull();
	await page.goto('/transactions');
	await expect(page).toHaveURL('/login');
});

test('an expired session leads to the login, also with something typed', async ({
	page,
	account,
	backend
}) => {
	expect(backend).toBeTruthy();
	await openApp(page, account);
	await page.keyboard.press('n');
	await page.getByLabel('Amount').fill('5');
	await page.route('/api/transactions/**', (route) =>
		route.fulfill({ status: 401, json: { code: 'UNAUTHORIZED', message: '' } })
	);
	await page.getByRole('link', { name: 'Transactions' }).click();
	await expect(page.getByRole('alert')).toContainText('Your session has expired');
});
