import { expect, openApp, test, today, YEAR, type Page } from './fixtures.ts';

const amount = (page: Page) => page.getByLabel('Amount');
const save = (page: Page) => page.getByRole('button', { name: 'Save' });
const choose = (page: Page, name: string) => page.getByRole('radio', { name, exact: true });
const pick = (page: Page, name: string) =>
	page.locator('label', { has: choose(page, name) }).click();
const row = (page: Page, name: string) => page.getByRole('main').getByRole('link', { name });

async function openList(page: Page) {
	await page.getByRole('link', { name: 'Transactions' }).click();
	await expect(page.getByRole('heading', { name: 'Transactions' })).toBeVisible();
}

test.beforeEach(async ({ page, account, backend }) => {
	expect(backend).toBeTruthy(); // the data must exist before the app starts
	await openApp(page, account);
});

test('recording an expense takes few steps and updates the balance', async ({ page, backend }) => {
	await page.getByRole('link', { name: 'Add transaction' }).click();
	await expect(amount(page)).toBeFocused();
	await page.keyboard.type('12,50');
	await expect(page.getByText('= 12.50 EUR')).toBeVisible();
	await pick(page, 'Food');
	await pick(page, 'Market');
	await save(page).click();

	await expect(page).toHaveURL('/');
	await expect(page.getByRole('status').getByText('Saved')).toBeVisible();
	await expect(page.getByText('− 12.50 €').first()).toBeVisible();
	expect(await backend.rows()).toMatchObject([
		{
			tr_date: today(),
			tr_type: 'expense',
			primary: 'Food',
			secondary: 'Market',
			name: 'Market', // nothing typed
			value: 12.5,
			currency: 'EUR'
		}
	]);
	await openList(page);
	await expect(page.getByRole('heading', { name: 'Today' })).toBeVisible();
	await expect(row(page, 'Market')).toContainText('Food · Market');
});

test('income has its own categories and no subcategory', async ({ page, backend }) => {
	await page.goto('/transactions/new');
	await pick(page, 'Food');
	await pick(page, 'Income');
	await expect(page.getByRole('heading', { name: 'New income' })).toBeVisible();
	await expect(choose(page, 'Food')).toHaveCount(0);
	await amount(page).fill('1.900');
	await pick(page, 'Salary');
	await page.getByLabel('Name', { exact: true }).fill(' December pay ');
	await page.getByLabel('Notes').fill('line 1\nline 2');
	await save(page).click();
	// Opened directly, so there is no previous screen to go back to.
	await expect(page).toHaveURL('/');
	await expect(page.getByText('+ 1,900.00 €').first()).toBeVisible();
	expect(await backend.rows()).toMatchObject([
		{ tr_type: 'income', name: 'December pay', value: 1900, description: 'line 1\nline 2' }
	]);
});

test('what is missing is explained, and nothing is sent', async ({ page, backend }) => {
	await page.goto('/transactions/new');
	await expect(choose(page, 'Food')).toBeAttached();
	await save(page).click();
	await expect(page.getByText('Enter an amount above 0')).toBeVisible();
	await expect(page.getByText('Choose a category.')).toBeVisible();
	await expect(amount(page)).toBeFocused();
	for (const wrong of ['0', '-5', '1.2.3', 'abc']) {
		await amount(page).fill(wrong);
		await expect(page.getByText('Enter an amount above 0')).toBeVisible();
	}
	await amount(page).fill('5');
	await pick(page, 'Health');
	await page.getByLabel('Date').fill('');
	await save(page).click();
	await expect(page.getByText('Enter a valid date.')).toBeVisible();
	expect(await backend.rows()).toEqual([]);
});

test('double-tapping Save creates only one transaction', async ({ page, backend }) => {
	let posts = 0;
	await page.route('/api/transactions/', async (route) => {
		if (route.request().method() === 'POST') {
			posts++;
			await new Promise((resolve) => setTimeout(resolve, 400));
		}
		await route.continue();
	});
	await page.goto('/transactions/new');
	await amount(page).fill('5');
	await pick(page, 'Health');
	await save(page).evaluate((button: HTMLButtonElement) => {
		button.click();
		button.click();
		button.form?.requestSubmit();
	});
	await expect(save(page)).toBeDisabled();
	await expect(page).toHaveURL('/');
	expect(posts).toBe(1);
	expect(await backend.rows()).toHaveLength(1);
});

test('after an error everything typed is still there', async ({ page, backend }) => {
	await page.goto('/transactions/new');
	await amount(page).fill('7');
	await pick(page, 'Food');
	await pick(page, 'Bar');
	await page.getByLabel('Name', { exact: true }).fill('Coffee');
	await page.route('/api/transactions/', (route) => route.fulfill({ status: 502, body: '' }));
	await save(page).click();
	await expect(page.getByRole('alert')).toHaveText("Can't reach the server.");
	await expect(amount(page)).toHaveValue('7');
	await expect(choose(page, 'Bar')).toBeChecked();
	await page.unroute('/api/transactions/');
	await save(page).click();
	await expect(page).toHaveURL('/');
	expect(await backend.rows()).toMatchObject([{ name: 'Coffee', value: 7, secondary: 'Bar' }]);
});

test('editing changes only what the user changes', async ({ page, backend }) => {
	// Three decimals, as another client could have recorded.
	await backend.add([
		{ name: 'Taxi', value: 20.125, currency: 'USD', description: 'two\nlines', secondary: 'Bar' }
	]);
	await openList(page);
	await expect(row(page, 'Taxi')).toContainText('− 20.13 $');
	await row(page, 'Taxi').click();
	await expect(page.getByRole('heading', { name: 'Edit expense' })).toBeVisible();
	await expect(choose(page, 'Bar')).toBeChecked();
	await expect(page.getByLabel('Currency')).toHaveValue('USD');
	await page.getByLabel('Name', { exact: true }).fill('Night taxi');
	await save(page).click();

	await expect(page).toHaveURL('/transactions');
	await expect(row(page, 'Night taxi')).toBeVisible();
	expect(await backend.rows()).toMatchObject([
		{
			name: 'Night taxi',
			value: 20.125,
			currency: 'USD',
			description: 'two\nlines',
			secondary: 'Bar',
			tr_date: today()
		}
	]);

	await row(page, 'Night taxi').click();
	await amount(page).fill('30');
	await save(page).click();
	await expect(row(page, 'Night taxi')).toContainText('− 30.00 $');
});

test('the categories follow the year of the date', async ({ page, backend }) => {
	await page.goto('/transactions/new');
	await amount(page).fill('5');
	await pick(page, 'Food');
	await pick(page, 'Market');

	// Food exists last year too, but not Market.
	await page.getByLabel('Date').fill(`${YEAR - 1}-03-10`);
	await expect(page.getByText(`Category (${YEAR - 1})`)).toBeVisible();
	await expect(choose(page, 'Old')).toBeAttached();
	await expect(choose(page, 'Food')).toBeChecked();
	await expect(choose(page, 'Home')).toHaveCount(0);
	await expect(
		page.getByText(`The subcategory "Market" doesn't exist in ${YEAR - 1}.`)
	).toBeVisible();

	await pick(page, 'Old');
	await page.getByLabel('Date').fill(today());
	await expect(page.getByText(`"Old" doesn't exist in ${YEAR}.`)).toBeVisible();
	await page.getByLabel('Date').fill(`${YEAR - 5}-01-01`);
	await expect(page.getByText(`There are no categories for ${YEAR - 5} yet.`)).toBeVisible();

	await page.getByLabel('Date').fill(`${YEAR - 1}-03-10`);
	await pick(page, 'Old');
	await save(page).click();
	await expect(page).toHaveURL('/');
	expect(await backend.rows()).toMatchObject([{ primary: 'Old', tr_date: `${YEAR - 1}-03-10` }]);
});

test('the last used currency is proposed, and a removed one is still shown', async ({
	page,
	backend
}) => {
	await page.goto('/transactions/new');
	await expect(page.getByLabel('Currency')).toHaveValue('EUR');
	await amount(page).fill('5');
	await page.getByLabel('Currency').selectOption('USD');
	await pick(page, 'Health');
	await save(page).click();
	await expect(page).toHaveURL('/');
	await page.goto('/transactions/new');
	await expect(page.getByLabel('Currency')).toHaveValue('USD');

	await backend.call('DELETE', '/settings/currencies/?currency_code=USD');
	await page.goto('/transactions/new');
	await expect(page.getByLabel('Currency')).toHaveCount(0); // only EUR is left
	await page.goto('/transactions');
	await row(page, 'Health').click();
	await expect(page.getByLabel('Currency')).toHaveValue('USD');
});

test('deleting asks first, and Back only closes the question', async ({ page, backend }) => {
	await backend.add([{ name: 'Mistake' }, { name: 'Keep' }]);
	await openList(page);
	await row(page, 'Mistake').click();
	const sheet = page.getByRole('dialog', { name: 'Delete this transaction?' });
	const ask = page.getByRole('button', { name: 'Delete' });

	await ask.click();
	await expect(sheet).toBeVisible();
	await page.goBack();
	await expect(sheet).toBeHidden();
	await expect(page.getByRole('heading', { name: 'Edit expense' })).toBeVisible();

	await ask.click();
	await page.keyboard.press('Escape');
	await expect(sheet).toBeHidden();
	await ask.click();
	await sheet.getByRole('button', { name: 'Cancel' }).click();
	await expect(sheet).toBeHidden();
	expect(await backend.rows()).toHaveLength(2);

	await ask.click();
	await sheet.getByRole('button', { name: 'Delete' }).click();
	await expect(page).toHaveURL('/transactions');
	await expect(row(page, 'Keep')).toBeVisible();
	await expect(row(page, 'Mistake')).toHaveCount(0);
	expect(await backend.rows()).toMatchObject([{ name: 'Keep' }]);
});

test('an edit page without its transaction leads to the list', async ({ page, backend }) => {
	await backend.add([{ name: 'Lunch' }]);
	await openList(page);
	await row(page, 'Lunch').click();
	await expect(page.getByRole('heading', { name: 'Edit expense' })).toBeVisible();
	await page.reload();
	await expect(page).toHaveURL('/transactions');
	await expect(row(page, 'Lunch')).toBeVisible();
});

test('a long list loads completely, and keeps its place after an edit', async ({
	page,
	backend
}) => {
	const day = (index: number) => `${YEAR - 1}-${String(12 - (index % 12)).padStart(2, '0')}-05`;
	await backend.add([
		// More on one day than fits in a page
		...Array.from({ length: 70 }, (_, i) => ({ name: `Same ${i}`, tr_date: today() })),
		...Array.from({ length: 90 }, (_, i) => ({ name: `Other ${i}`, tr_date: day(i) }))
	]);
	await openList(page);
	const links = page.getByRole('main').getByRole('link');
	await expect(links.first()).toBeVisible();
	expect(await links.count()).toBeLessThan(160);
	await expect(async () => {
		await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
		expect(await links.count()).toBe(160);
	}).toPass();
	await expect(page.getByRole('status', { name: 'Loading more' })).toHaveCount(0);
	const names = await links.locator('span.font-medium').allTextContents();
	expect(new Set(names).size).toBe(160);

	await row(page, 'Other 40').scrollIntoViewIfNeeded();
	const before = await page.evaluate(() => scrollY);
	expect(before).toBeGreaterThan(1000);
	await row(page, 'Other 40').click();
	await page.getByLabel('Name', { exact: true }).fill('Changed');
	await save(page).click();
	await expect(row(page, 'Changed')).toBeInViewport();
	expect(Math.abs((await page.evaluate(() => scrollY)) - before)).toBeLessThan(5);
});

test('the list explains when it is empty or cannot load', async ({ page }) => {
	await openList(page);
	await expect(page.getByText('No transactions yet')).toBeVisible();
	await page.getByRole('main').getByRole('button', { name: 'Add transaction' }).click();
	await expect(page).toHaveURL('/transactions/new');
	await page.getByRole('button', { name: 'Close' }).click();
	await expect(page).toHaveURL('/transactions');
	await page.route('/api/transactions/?*', (route) => route.fulfill({ status: 502, body: '' }));
	await page.reload();
	await expect(page.getByRole('alert')).toContainText("Can't reach the server.");
	await page.unroute('/api/transactions/?*');
	await page.getByRole('button', { name: 'Try again' }).click();
	await expect(page.getByText('No transactions yet')).toBeVisible();
});
