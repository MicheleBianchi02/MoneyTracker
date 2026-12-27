import { balance, expect, logIn, PASSWORD, test } from './fixtures.ts';

const alert = 'alert';

test('a new account works at once, survives a reload and can log out', async ({
	page,
	username
}) => {
	await page.goto('/');
	await expect(page).toHaveURL('/login');
	await page.getByRole('link', { name: 'Create an account' }).click();
	await page.getByLabel('Username').fill(`${username} `); // a keyboard's extra space
	await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
	await page.getByRole('button', { name: 'Create account' }).click();

	await expect(page).toHaveURL('/welcome');
	await page.getByRole('button', { name: 'Continue' }).click();
	await page.getByRole('button', { name: 'Skip for now' }).click();
	await expect(page).toHaveURL('/');
	await expect(balance(page)).toBeVisible();
	await page.reload();
	await expect(balance(page)).toBeVisible();

	await page.getByRole('link', { name: 'Settings' }).click();
	await expect(page.getByText(`Logged in as ${username}`)).toBeVisible();
	await page.getByRole('button', { name: 'Log out' }).click();
	await expect(page).toHaveURL('/login');
	expect(await page.evaluate(() => localStorage.getItem('mt-token'))).toBeNull();
	await page.goto('/settings');
	await expect(page).toHaveURL('/login');

	await logIn(page, username);
	await expect(balance(page)).toBeVisible();
	// Logging in replaced the login page, and a logged-in user never sees it again.
	await page.goto('/login');
	await expect(page).toHaveURL('/');
});

test('login explains what is wrong', async ({ page, account }) => {
	await page.goto('/login');
	await page.getByRole('button', { name: 'Log in' }).click();
	await expect(page.getByText('Enter your username.')).toBeVisible();
	await expect(page.getByLabel('Username')).toBeFocused();

	await logIn(page, account.username, 'wrong-password');
	await expect(page.getByRole(alert)).toHaveText('Wrong username or password.');
	await expect(page.getByLabel('Username')).toHaveValue(account.username);
	await expect(page).toHaveURL('/login');
});

test('sign-up refuses what the server would accept', async ({ page, account }) => {
	await page.goto('/signup');
	const submit = page.getByRole('button', { name: 'Create account' });
	const password = page.getByLabel('Password', { exact: true });

	await page.getByLabel('Username').fill('   ');
	await submit.click();
	await expect(page.getByText('Choose a username.')).toBeVisible();

	await page.getByLabel('Username').fill(account.username);
	await password.fill('short');
	await submit.click();
	await expect(page.getByText('Use at least 8 characters.')).toBeVisible();
	await expect(password).toBeFocused();

	await password.fill(PASSWORD);
	await submit.click();
	await expect(page.getByRole(alert)).toHaveText('This username is already taken.');
});

test('the password can be shown', async ({ page }) => {
	await page.goto('/login');
	const password = page.getByLabel('Password', { exact: true });
	await password.fill('secret');
	await expect(password).toHaveAttribute('type', 'password');
	await page.getByRole('button', { name: 'Show password' }).click();
	await expect(password).toHaveAttribute('type', 'text');
	await expect(password).toHaveValue('secret');
});

test('an expired session leads to the login page and says why', async ({ page, account }) => {
	// At start
	await page.goto('/login');
	await page.evaluate(() => localStorage.setItem('mt-token', 'expired'));
	await page.goto('/reports');
	await expect(page).toHaveURL('/login?expired');
	await expect(page.getByRole(alert)).toContainText('session has expired');

	// While using the app
	await logIn(page, account.username);
	await expect(balance(page)).toBeVisible();
	await page.getByRole('link', { name: 'Reports' }).click();
	await page.route('/api/**', (route) =>
		route.fulfill({ status: 401, json: { message: 'Unauthorized', code: 'UNAUTHORIZED' } })
	);
	await page.getByRole('link', { name: 'Home' }).click();
	await expect(page).toHaveURL('/login?expired');
});

test('logging out in one tab closes the others', async ({ page, context, account }) => {
	await logIn(page, account.username);
	await expect(balance(page)).toBeVisible();
	const other = await context.newPage();
	await other.goto('/settings');
	await other.getByRole('button', { name: 'Log out' }).click();
	await expect(page).toHaveURL('/login');
});
