import { expect, logIn, openApp, PASSWORD, test, YEAR, type Page } from './fixtures.ts';

const edit = (page: Page, name: string) =>
	page.getByRole('button', { name: `Edit ${name}`, exact: true }).click();
const dialog = (page: Page) => page.getByRole('dialog');
const toast = (page: Page, text: string) =>
	expect(page.getByRole('status').getByText(text)).toBeVisible();

test.beforeEach(async ({ page, account, backend }) => {
	expect(backend).toBeTruthy();
	await openApp(page, account);
	await page.getByRole('link', { name: 'Settings' }).click();
});

test('categories can be added, renamed and deleted', async ({ page, backend }) => {
	await backend.add([{ name: 'Lunch', secondary: 'Bar' }]);
	await page.getByRole('link', { name: 'Categories' }).click();
	await page.getByRole('button', { name: 'Add category' }).click();
	const name = dialog(page).getByLabel('Name');
	await dialog(page).getByRole('button', { name: 'Save' }).click();
	await expect(dialog(page).getByText('Enter a name.')).toBeVisible();
	await name.fill('FOOD');
	await expect(dialog(page).getByText('already exists')).toBeVisible();
	await name.fill('Travel');
	await dialog(page).getByRole('button', { name: 'Save' }).click();
	await expect(dialog(page)).toBeHidden();

	await page.getByRole('button', { name: 'Travel', exact: true }).click();
	await page.getByRole('button', { name: 'Add subcategory' }).click();
	await name.fill('Hotel');
	await dialog(page).getByRole('button', { name: 'Save' }).click();
	await expect(page.getByRole('list', { name: 'Subcategories of Travel' })).toContainText('Hotel');

	// First the children. The list stays open meanwhile, also after a new name.
	await edit(page, 'Travel');
	await expect(dialog(page).getByText('delete its subcategories first')).toBeVisible();
	await name.fill('Trips & co');
	await dialog(page).getByRole('button', { name: 'Save' }).click();
	await expect(page.getByRole('list', { name: 'Subcategories of Trips & co' })).toBeVisible();
	for (const gone of ['Hotel', 'Trips & co']) {
		await edit(page, gone);
		await dialog(page).getByRole('button', { name: 'Delete' }).click();
		await expect(dialog(page).getByText(`Delete "${gone}"?`)).toBeVisible();
		await dialog(page).getByRole('button', { name: 'Delete' }).click();
		await expect(dialog(page)).toBeHidden();
		await expect(page.getByRole('button', { name: `Edit ${gone}` })).toHaveCount(0);
	}

	await page.getByRole('button', { name: 'Food', exact: true }).click();
	await edit(page, 'Bar');
	await dialog(page).getByRole('button', { name: 'Delete' }).click();
	await dialog(page).getByRole('button', { name: 'Delete' }).click();
	await expect(dialog(page).getByRole('alert')).toContainText('This category has transactions.');
	await page.goBack(); // closes only the sheet
	await expect(dialog(page)).toBeHidden();
	expect(await backend.categoryNames(YEAR)).toEqual([
		'expense Food',
		'expense Food/Bar',
		'expense Food/Market',
		'expense Health',
		'expense Home',
		'expense Home/Rent',
		'income Salary'
	]);
	await page.getByRole('button', { name: 'Close' }).click();
	await expect(page).toHaveURL('/settings');
});

test('each year and type has its own categories', async ({ page, backend }) => {
	await page.getByRole('link', { name: 'Categories' }).click();
	await page.getByText('Income', { exact: true }).click();
	await expect(page.getByRole('button', { name: 'Edit Salary' })).toBeVisible();
	await page.getByRole('button', { name: 'Previous year' }).click();
	await expect(page.getByText('There are no income categories yet.')).toBeVisible();
	await page.getByRole('button', { name: 'Add category' }).click();
	await dialog(page).getByLabel('Name').fill('Bonus');
	await dialog(page).getByLabel('Name').press('Enter');
	await expect(page.getByRole('button', { name: 'Edit Bonus' })).toBeVisible();
	await page.reload();
	await expect(page.getByLabel('Year', { exact: true })).toHaveValue(String(YEAR - 1));
	expect(await backend.categoryNames(YEAR - 1)).toContain('income Bonus');
	expect(await backend.categoryNames(YEAR)).not.toContain('income Bonus');
});

test('currencies can be added, removed and made the main one', async ({ page, backend }) => {
	await backend.add([{ value: 10 }]);
	await expect(page.getByRole('button', { name: 'Remove EUR' })).toHaveCount(0);
	const add = page.getByRole('button', { name: 'Add', exact: true });
	await expect(add).toBeDisabled();
	await page.getByLabel('Add a currency').selectOption('GBP');
	await add.click();
	await expect(page.getByRole('button', { name: 'Remove GBP' })).toBeVisible();
	await expect(page.getByLabel('Add a currency').locator('option[value=GBP]')).toHaveCount(0);

	await page.getByLabel('Main currency').selectOption('GBP');
	await expect(page.getByRole('button', { name: 'Remove EUR' })).toBeVisible();
	await expect(page.getByRole('button', { name: 'Remove GBP' })).toHaveCount(0);
	await page.getByRole('button', { name: 'Remove USD' }).click();
	await expect(page.getByRole('button', { name: 'Remove USD' })).toHaveCount(0);
	await page.getByRole('link', { name: 'Home' }).click();
	const hero = page.locator('section', { has: page.getByRole('heading', { name: 'Balance' }) });
	await expect(hero.locator('p')).toContainText('£');
});

test('a change that cannot be saved is undone and explained', async ({ page }) => {
	await page.route('/api/settings/**', (route) =>
		route.request().method() === 'GET' ? route.continue() : route.fulfill({ status: 502, body: '' })
	);
	await page.getByLabel('Main currency').selectOption('USD');
	await expect(page.getByRole('alert')).toHaveText("Can't reach the server.");
	await expect(page.getByLabel('Main currency')).toHaveValue('EUR');
	await page.getByLabel('Number format').selectOption('dot_comma');
	await expect(page.getByLabel('Number format')).toHaveValue('comma_dot');
});

test('the number format is used everywhere', async ({ page, backend }) => {
	await backend.add([{ value: 1234.5 }]);
	await page.getByLabel('Number format').selectOption({ label: '1.000,00' });
	await toast(page, 'Saved');
	await page.getByRole('link', { name: 'Transactions' }).click();
	await expect(page.getByText('− 1.234,50 €')).toBeVisible();
	await page.getByRole('main').getByRole('link', { name: 'Lunch' }).click();
	await expect(page.getByLabel('Amount')).toHaveValue('1234,50');
});

test('with other currencies turned off, none are offered', async ({ page, backend }) => {
	await backend.call('POST', '/settings/', { setting_name: 'multi_currency_active', value: false });
	await page.goto('/');
	await expect(page.getByRole('heading', { name: 'Balance' })).toBeVisible();
	await expect(page.getByLabel('Currency of this screen')).toHaveCount(0);
	await page.goto('/transactions');
	await page.getByRole('button', { name: 'Filters', exact: true }).click();
	await expect(page.getByRole('button', { name: 'Show transactions' })).toBeVisible();
	await expect(page.getByLabel('Show amounts in')).toHaveCount(0);
});

test('username and password can be changed', async ({ page, account, request }) => {
	await page.getByRole('button', { name: 'Change username' }).click();
	const username = dialog(page).getByLabel('New username');
	await username.fill('demo');
	await dialog(page).getByRole('button', { name: 'Save' }).click();
	await expect(dialog(page).getByRole('alert')).toHaveText('This username is already taken.');
	await username.fill(`${account.username}-new`);
	await dialog(page).getByRole('button', { name: 'Save' }).click();
	await expect(page.getByText(`Logged in as ${account.username}-new`)).toBeVisible();

	await page.getByRole('button', { name: 'Change password' }).click();
	const current = dialog(page).getByLabel('Current password', { exact: true });
	const next = dialog(page).getByLabel('New password', { exact: true });
	await current.fill('wrong');
	await next.fill('short');
	await dialog(page).getByRole('button', { name: 'Save' }).click();
	await expect(dialog(page).getByText('Use at least 8 characters.')).toBeVisible();
	await next.fill('another-password');
	await dialog(page).getByRole('button', { name: 'Save' }).click();
	await expect(dialog(page).getByRole('alert')).toHaveText('The current password is wrong.');
	await current.fill(PASSWORD);
	await dialog(page).getByRole('button', { name: 'Save' }).click();
	await expect(dialog(page)).toBeHidden();

	await page.getByRole('button', { name: 'Log out' }).click();
	await logIn(page, `${account.username}-new`, 'another-password');
	await expect(page.getByRole('heading', { name: 'Balance' })).toBeVisible();
	// The clean-up after the test knows only the old ones.
	const response = await request.delete('/api/users/', {
		headers: { Authorization: `Bearer ${account.token}` },
		data: { current_password: 'another-password' }
	});
	expect(response.ok()).toBe(true);
});

test('deleting the account needs the password', async ({ page, account }) => {
	await page.getByRole('button', { name: 'Delete account' }).click();
	await expect(dialog(page).getByText("They can't be recovered.")).toBeVisible();
	const confirm = dialog(page).getByRole('button', { name: 'Delete everything' });
	await confirm.click();
	await expect(dialog(page).getByText('Enter your password.')).toBeVisible();
	const password = dialog(page).getByLabel('Current password', { exact: true });
	await password.fill('wrong');
	await confirm.click();
	await expect(dialog(page).getByRole('alert')).toHaveText('The current password is wrong.');
	await password.fill(PASSWORD);
	await confirm.click();
	await expect(page).toHaveURL('/login');
	await logIn(page, account.username);
	await expect(page.getByRole('alert')).toHaveText('Wrong username or password.');
});
