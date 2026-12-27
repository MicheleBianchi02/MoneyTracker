import { expect, openApp, test, YEAR, type Backend, type Page, type Row } from './fixtures.ts';

const LAST_YEAR = YEAR - 1;
const RANGE = `begin_date=${LAST_YEAR}-12-01&end_date=${LAST_YEAR}-12-31`;
const section = (page: Page, name: string) =>
	page.locator('section', { has: page.getByRole('heading', { name, exact: true }) });
const homeCurrency = (page: Page) => page.getByLabel('Currency of this screen');
const row = (page: Page, name: string) => page.getByRole('main').getByRole('link', { name });
const money = (value: number) => Math.abs(value).toFixed(2);

/** What each transaction is worth, by name, as the backend says. */
async function worth(backend: Backend, currency: string) {
	const { transactions } = await backend.call<{ transactions: Row[] }>(
		'GET',
		`/transactions/?to_currency=${currency}`
	);
	return Object.fromEntries(transactions.map(({ name, value }) => [name, money(value)]));
}

test.beforeEach(async ({ page, account, backend }) => {
	await backend.categories(LAST_YEAR, 'income', ['Salary']);
	await backend.add([
		{ name: 'Euros', tr_date: `${LAST_YEAR}-12-10`, value: 200 },
		{ name: 'Dollars', tr_date: `${LAST_YEAR}-12-11`, value: 90, currency: 'USD' },
		{ name: 'Pay', tr_date: `${LAST_YEAR}-12-12`, value: 500, tr_type: 'income', primary: 'Salary' }
	]);
	await openApp(page, account);
});

test('all of Home follows the chosen currency', async ({ page, backend }) => {
	await page.goto(`/?month=${LAST_YEAR}-12`);
	const hero = section(page, 'Balance');
	for (const [code, symbol] of [
		['EUR', '€'],
		['USD', '$']
	] as const) {
		await homeCurrency(page).selectOption(code);
		const totals = await backend.call<{ tot_income: number; tot_expense: number }>(
			'GET',
			`/transactions/balance/?to_currency=${code}&${RANGE}`
		);
		const values = await worth(backend, code);
		await expect(hero.locator('p')).toContainText(
			`${money(totals.tot_income - totals.tot_expense)}\u00a0${symbol}`
		);
		await expect(hero.locator('dd').nth(1)).toContainText(money(totals.tot_expense));
		await expect(section(page, 'Spending during the month').locator('dd').first()).toContainText(
			`${money(totals.tot_expense)}\u00a0${symbol}`
		);
		const recent = section(page, 'Recent').locator('li');
		await expect(recent.nth(1)).toContainText(`− ${values.Dollars} ${symbol}`);
		await expect(recent.nth(2)).toContainText(`− ${values.Euros} ${symbol}`);
		await expect(section(page, 'Top expenses').locator('li').first()).toContainText(
			`${values.Euros}\u00a0${symbol}`
		);
	}
	// The original amount stays visible where it differs
	const recent = section(page, 'Recent').locator('li');
	await expect(recent.nth(2)).toContainText('200.00\u00a0€');
	await expect(recent.nth(1)).not.toContainText('€');
});

test('the currency of Home survives an edit and a change of month', async ({ page, backend }) => {
	await page.goto(`/?month=${LAST_YEAR}-11`);
	await homeCurrency(page).focus();
	await homeCurrency(page).selectOption('USD');
	await expect(section(page, 'Balance').locator('p')).toContainText('$');
	await expect(homeCurrency(page)).toBeFocused();
	await page.getByRole('link', { name: 'Next month' }).click();
	await expect(page).toHaveURL(`/?month=${LAST_YEAR}-12&currency=USD`);

	// The form always has the original amount, and saves that one.
	await section(page, 'Recent').getByRole('link', { name: 'Euros' }).click();
	await expect(page.getByLabel('Amount')).toHaveValue('200.00');
	await expect(page.getByLabel('Currency')).toHaveValue('EUR');
	await page.getByLabel('Name', { exact: true }).fill('Still euros');
	await page.getByRole('button', { name: 'Save' }).click();
	await expect(section(page, 'Recent')).toContainText('Still euros');
	await expect(homeCurrency(page)).toHaveValue('USD');
	expect(await backend.rows()).toContainEqual(
		expect.objectContaining({ name: 'Still euros', value: 200, currency: 'EUR' })
	);

	await page.getByRole('link', { name: 'See all' }).click();
	await expect(page.getByRole('button', { name: 'Remove filter: In USD' })).toBeVisible();
	await page.getByRole('link', { name: 'Home' }).click();
	await expect(homeCurrency(page)).toHaveValue('EUR');
});

test('the list shows original amounts, or all in one currency', async ({ page, backend }) => {
	await page.getByRole('link', { name: 'Transactions' }).click();
	await expect(row(page, 'Dollars')).toContainText('− 90.00 $');
	await expect(row(page, 'Euros')).toContainText('− 200.00 €');

	await page.getByRole('button', { name: 'Filters', exact: true }).click();
	await page.getByLabel('Show amounts in').selectOption('EUR');
	await page.getByRole('button', { name: 'Show transactions' }).click();
	const values = await worth(backend, 'EUR');
	await expect(row(page, 'Dollars')).toContainText(`− ${values.Dollars} €`);
	await expect(row(page, 'Dollars')).toContainText('90.00\u00a0$');
	await expect(row(page, 'Euros')).not.toContainText('$');

	// Together with a search, and as a table
	await page.evaluate(() => localStorage.setItem('mt-list-view', 'table'));
	await page.getByRole('searchbox').fill('dollars');
	await expect(page).toHaveURL('/transactions?q=dollars&currency=EUR');
	await page.reload();
	await expect(page.getByRole('row')).toHaveCount(2);
	await expect(page.getByRole('cell').last()).toContainText(`− ${values.Dollars} €`);

	await page.getByRole('button', { name: 'Remove filter: In EUR' }).click();
	await expect(page.getByRole('cell').last()).toHaveText('−\u00a090.00\u00a0$');
});

test('converted amounts are there on every page of a long list', async ({ page, backend }) => {
	await backend.add(
		Array.from({ length: 130 }, (_, i) => ({
			name: `Many ${i}`,
			tr_date: `${LAST_YEAR}-0${1 + (i % 3)}-10`,
			value: 1 + i,
			currency: i % 2 ? 'USD' : 'EUR'
		}))
	);
	await page.goto('/transactions?currency=USD');
	const amounts = page.locator('main li a > span:last-child > span > span:first-child');
	await expect(amounts.first()).toBeVisible();
	await expect(async () => {
		await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
		expect(await page.locator('main li').count()).toBe(133);
	}).toPass();
	const texts = await page
		.locator('main li a > span:last-child > span > span:nth-child(1)')
		.allInnerTexts();
	expect(texts).toHaveLength(133);
	expect(texts.filter((text) => !text.endsWith('$'))).toEqual([]);
});

test('an unknown currency in the address is ignored', async ({ page }) => {
	await page.goto('/transactions?currency=GBP');
	await expect(row(page, 'Dollars')).toContainText('− 90.00 $');
	await expect(page.getByRole('button', { name: /Remove filter/ })).toHaveCount(0);
	await page.goto('/?currency=GBP');
	await expect(homeCurrency(page)).toHaveValue('EUR');
});
