import {
	balance,
	Backend,
	expect,
	logIn,
	openApp,
	PASSWORD,
	test,
	today,
	YEAR,
	type Page
} from './fixtures.ts';

const pick = (page: Page, name: string) =>
	page.locator('label', { has: page.getByRole('radio', { name, exact: true }) }).click();

test('from sign-up to the first transaction, also when interrupted', async ({
	page,
	request,
	username
}) => {
	await page.goto('/signup');
	await page.getByLabel('Username').fill(username);
	await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
	await page.getByRole('button', { name: 'Create account' }).click();

	await expect(page.getByRole('heading', { name: 'Your main currency' })).toBeVisible();
	await page.goto('/transactions/new'); // no way around it
	await expect(page).toHaveURL('/welcome');
	await expect(page.getByLabel('Main currency')).toHaveValue('EUR');
	await page.getByLabel('Main currency').selectOption('CHF');
	await page.getByRole('button', { name: 'Continue' }).click();
	await expect(page.getByRole('heading', { name: 'Your categories' })).toBeVisible();

	// Closed here and opened again: Home leads back to what is missing.
	await page.goto('/');
	await expect(page.getByText(`There are no categories for ${YEAR} yet.`)).toBeVisible();
	await page.goto('/welcome');
	await page.getByRole('checkbox', { name: 'Leisure' }).uncheck();
	await page.getByText('Bar', { exact: true }).click(); // no bars
	const own = page.getByLabel('Another expense category');
	await own.fill('food');
	await own.press('Enter');
	await expect(page.getByText('A category with this name already exists.')).toBeVisible();
	await own.fill(' Cats ');
	await page.getByRole('button', { name: 'Add expense category' }).click();
	await expect(page.getByRole('checkbox', { name: 'Cats' })).toBeChecked();
	await page.getByRole('button', { name: 'Save categories' }).click();

	await expect(page).toHaveURL('/');
	await expect(balance(page)).toBeVisible();
	await expect(page.getByText('There are no categories')).toHaveCount(0);
	await page.getByRole('link', { name: 'Add transaction' }).click();
	await page.getByLabel('Amount').fill('12');
	await pick(page, 'Food');
	await pick(page, 'Groceries');
	await page.getByRole('button', { name: 'Save' }).click();
	await expect(page.getByText('− 12.00 CHF').first()).toBeVisible();

	const login = await request.post('/api/token', { form: { username, password: PASSWORD } });
	const { access_token } = (await login.json()) as { access_token: string };
	const names = await new Backend(request, access_token).categoryNames(YEAR);
	expect(names).toContain('expense Cats');
	expect(names).toContain('expense Food/Restaurant');
	expect(names).toContain('income Salary');
	expect(names).not.toContain('expense Food/Bar');
	expect(names).not.toContain('expense Leisure');
	await page.goto('/welcome'); // nothing left to do there
	await expect(page).toHaveURL('/');
});

test('a new year copies the last one, with subcategories', async ({ page, account, request }) => {
	const backend = new Backend(request, account.token);
	await backend.categories(YEAR - 1, 'expense', ['Food/Market', 'Food/Bar', 'Home']);
	await backend.categories(YEAR - 1, 'income', ['Salary']);
	await openApp(page, account);
	await page.getByRole('button', { name: 'Set up categories' }).click();
	await expect(page).toHaveURL(`/categories?year=${YEAR}`);
	await page.getByRole('button', { name: `Copy from ${YEAR - 1}` }).click();
	await page.getByRole('button', { name: 'Food', exact: true }).click();
	await expect(page.getByRole('list', { name: 'Subcategories of Food' })).toContainText('Market');
	expect(await backend.categoryNames(YEAR)).toEqual(await backend.categoryNames(YEAR - 1));

	await page.getByRole('button', { name: 'Close' }).click();
	await expect(balance(page)).toBeVisible();
	await expect(page.getByRole('button', { name: 'Set up categories' })).toHaveCount(0);
});

test('the transaction form offers the same, and loses nothing typed', async ({
	page,
	account,
	backend
}) => {
	await openApp(page, account);
	await page.goto('/transactions/new');
	await page.getByLabel('Amount').fill('33');
	await page.getByLabel('Name', { exact: true }).fill('Old bill');
	await page.getByLabel('Date').fill(`${YEAR + 1}-01-02`);
	await page.getByRole('button', { name: `Copy from ${YEAR}` }).click();
	await pick(page, 'Home');
	await pick(page, 'Rent');

	// A year before all others can only copy a later one. This time, start fresh.
	await page.getByLabel('Date').fill(`${YEAR - 3}-01-02`);
	await expect(page.getByRole('button', { name: `Copy from ${YEAR - 1}` })).toBeVisible();
	await page.getByRole('button', { name: 'Start fresh' }).click();
	await page.getByLabel('Another expense category').fill('Ancient');
	await page.getByLabel('Another expense category').press('Enter'); // must not send the form
	await page.getByRole('button', { name: 'Save categories' }).click();
	await pick(page, 'Ancient');
	await expect(page.getByLabel('Amount')).toHaveValue('33');
	await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Old bill');
	// Not saved: for such an old date the backend may first download exchange rates.
	expect(await backend.rows()).toEqual([]);
	expect(await backend.categoryNames(YEAR - 3)).toContain('expense Ancient');
});

test('a category can be created from the transaction form', async ({ page, account, backend }) => {
	await openApp(page, account);
	await page.goto('/transactions/new'); // opened directly
	await page.getByLabel('Amount').fill('8');
	await page.getByRole('button', { name: 'Add category' }).click();
	const sheet = page.getByRole('dialog', { name: 'New expense category' });
	await sheet.getByLabel('Name').fill('Pets');
	await sheet.getByRole('button', { name: 'Save' }).click();
	await expect(sheet).toBeHidden();
	await expect(page.getByRole('radio', { name: 'Pets' })).toBeChecked();

	await pick(page, 'Food');
	await page.getByRole('button', { name: 'Add subcategory' }).click();
	const subSheet = page.getByRole('dialog', { name: 'New subcategory of Food' });
	await subSheet.getByLabel('Name').fill('Kebab');
	await subSheet.getByLabel('Name').press('Enter');
	await expect(page.getByRole('radio', { name: 'Kebab' })).toBeChecked();
	await page.getByRole('button', { name: 'Save', exact: true }).click();
	await expect(page).toHaveURL('/');
	expect(await backend.rows()).toMatchObject([
		{ primary: 'Food', secondary: 'Kebab', value: 8, tr_date: today() }
	]);
});

test('a user with everything set up never sees the setup', async ({ page, account, backend }) => {
	expect(backend).toBeTruthy();
	await logIn(page, account.username);
	await expect(balance(page)).toBeVisible();
	await expect(page).toHaveURL('/');
});
