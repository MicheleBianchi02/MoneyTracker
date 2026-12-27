import { expect, openApp, test, today, YEAR, type Page } from './fixtures.ts';

const LAST_YEAR = YEAR - 1;
const section = (page: Page, name: string) =>
	page.locator('section', { has: page.getByRole('heading', { name, exact: true }) });

/** "− 1,234.50 €" -> -1234.5 */
const read = (text: string) => Number(text.replace(/[^\d.−]/g, '').replace('−', '-'));

test.beforeEach(async ({ account, backend, page }) => {
	await backend.categories(LAST_YEAR, 'income', ['Salary']);
	await openApp(page, account);
});

test('the totals match the backend, also in a month without data', async ({ page, backend }) => {
	const income = { tr_type: 'income', primary: 'Salary', name: 'Pay' } as const;
	await backend.add([
		{ tr_date: `${LAST_YEAR}-11-01`, ...income, value: 1000.5 },
		{ tr_date: `${LAST_YEAR}-11-30`, value: 20, currency: 'USD' },
		{ tr_date: `${LAST_YEAR}-11-15`, value: 1330.25, primary: 'Old' },
		{ tr_date: `${LAST_YEAR}-12-31`, ...income, value: 1900, currency: 'USD' },
		{ tr_date: `${LAST_YEAR}-12-01`, value: 7.77 }
	]);

	const expected = { '10': 31, '11': 30, '12': 31 };
	for (const [month, lastDay] of Object.entries(expected)) {
		const range = `begin_date=${LAST_YEAR}-${month}-01&end_date=${LAST_YEAR}-${month}-${lastDay}`;
		const totals = await backend.call<{ tot_income: number; tot_expense: number }>(
			'GET',
			`/transactions/balance/?to_currency=EUR&${range}`
		);
		await page.goto(`/?month=${LAST_YEAR}-${month}`);
		const card = section(page, 'Balance');
		const [net, incomes, expenses] = await Promise.all([
			card.locator('p').innerText(),
			card.locator('dd').nth(0).innerText(),
			card.locator('dd').nth(1).innerText()
		]);
		expect(read(net)).toBeCloseTo(totals.tot_income - totals.tot_expense, 1);
		expect(read(incomes)).toBeCloseTo(totals.tot_income, 1);
		expect(read(expenses)).toBeCloseTo(-totals.tot_expense, 1);

		if (month === '10') {
			expect(net).toBe('0.00\u00a0€');
			await expect(
				page.getByText(`There are no transactions in October ${LAST_YEAR}.`)
			).toBeVisible();
			await expect(section(page, 'Top expenses')).toHaveCount(0);
		}
		if (month === '11') {
			expect(net).toMatch(/^−/); // spent more than earned
			const top = section(page, 'Top expenses').locator('li');
			await expect(top).toHaveCount(2);
			await expect(top.first()).toContainText('Old');
			await expect(top.first()).toContainText('1,330.25');
			await expect(section(page, 'By category').locator('li')).toHaveCount(2);
		}
	}
});

test('the chosen month survives an edit, and Back does not replay the months', async ({
	page,
	backend
}) => {
	await backend.add([{ name: 'Old lunch', tr_date: `${LAST_YEAR}-12-05` }]);
	await page.getByRole('link', { name: 'Settings' }).click();
	await page.getByRole('link', { name: 'Home' }).click();
	const month = page.getByRole('heading', { level: 1 });
	const previous = page.getByRole('link', { name: 'Previous month' });
	for (let step = new Date().getMonth() + 1; step > 0; step--) {
		const before = await month.innerText();
		await previous.click();
		await expect(month).not.toHaveText(before);
	}
	await expect(month).toHaveText(`December ${LAST_YEAR}`);
	await expect(section(page, 'Recent')).toContainText(
		new RegExp(`Food · \\w{3} 5 Dec ${LAST_YEAR}`)
	);

	await section(page, 'Recent').getByRole('link', { name: 'Old lunch' }).click();
	await page.getByLabel('Amount').fill('99');
	await page.getByRole('button', { name: 'Save' }).click();
	await expect(month).toHaveText(`December ${LAST_YEAR}`);
	await expect(section(page, 'Recent')).toContainText('− 99.00 €');

	await page.getByRole('link', { name: 'Next month' }).click();
	await expect(month).toHaveText(`January ${YEAR}`);
	await page.goBack();
	await expect(page).toHaveURL('/settings');
});

test('the Home tab returns to the current month', async ({ page }) => {
	const month = page.getByRole('heading', { level: 1 });
	const current = await month.innerText();
	await page.getByRole('link', { name: 'Previous month' }).click();
	await expect(month).not.toHaveText(current);
	await page.getByRole('link', { name: 'Home' }).click();
	await expect(month).toHaveText(current);
	await page.goto('/?month=2026-99');
	await expect(month).toHaveText(current);
});

test('Recent shows the five newest, including the one just added', async ({ page, backend }) => {
	await backend.add(
		Array.from({ length: 12 }, (_, i) => ({ name: `Lunch ${i + 1}`, tr_date: today() }))
	);
	await backend.add([{ name: 'Just added' }]);
	await page.reload();
	const names = section(page, 'Recent').locator('li span.font-medium');
	await expect(names).toHaveText(['Just added', 'Lunch 12', 'Lunch 11', 'Lunch 10', 'Lunch 9']);
	await page.getByRole('link', { name: 'See all' }).click();
	await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(13);
});

test('missing exchange rates are pointed out', async ({ page }) => {
	const warning = page.getByText('Some exchange rates are not up to date');
	await expect(warning).toHaveCount(0);
	await page.route('/api/transactions/balance/**', (route) =>
		route.fulfill({ json: { tot_income: 5, tot_expense: 0, is_valid: false } })
	);
	await page.reload();
	await expect(warning).toBeVisible();
});

test('a month years ago is two choices away', async ({ page }) => {
	await page.getByRole('link', { name: 'Settings' }).click();
	await page.getByRole('link', { name: 'Home' }).click();
	const month = page.getByRole('heading', { level: 1 });
	const sheet = page.getByRole('dialog', { name: 'Choose a month' });

	await month.getByRole('button').click();
	await page.goBack();
	await expect(sheet).toBeHidden();
	await month.getByRole('button').click();
	await sheet.getByLabel('Year', { exact: true }).selectOption(String(YEAR - 5));
	await sheet.getByRole('button', { name: `March ${YEAR - 5}` }).click();
	await expect(sheet).toBeHidden();
	await expect(month).toHaveText(`March ${YEAR - 5}`);
	await month.getByRole('button').click();
	await expect(sheet.getByRole('button', { name: `March ${YEAR - 5}` })).toHaveAttribute(
		'aria-pressed',
		'true'
	);
	await page.goBack();
	await page.goBack();
	await expect(page).toHaveURL('/settings');
});

test('top expenses are single ones, compared in one currency, and can be opened', async ({
	page,
	backend
}) => {
	await backend.add([
		{ name: 'Small', tr_date: `${LAST_YEAR}-12-03`, value: 1 },
		{ name: 'Big', tr_date: `${LAST_YEAR}-12-04`, value: 300 },
		{ name: 'Dollars', tr_date: `${LAST_YEAR}-12-05`, value: 301, currency: 'USD' },
		{ name: 'Before', tr_date: `${LAST_YEAR}-11-05`, value: 900 }
	]);
	const rates = await backend.call<{ transactions: { name: string; value: number }[] }>(
		'GET',
		`/transactions/?to_currency=EUR&begin_date=${LAST_YEAR}-12-01&end_date=${LAST_YEAR}-12-31`
	);
	const order = rates.transactions.toSorted((a, b) => b.value - a.value).map(({ name }) => name);
	expect(order).toHaveLength(3);

	await page.goto(`/?month=${LAST_YEAR}-12`);
	const items = section(page, 'Top expenses').locator('li');
	await expect(items).toHaveCount(3);
	for (const [index, name] of order.entries()) await expect(items.nth(index)).toContainText(name);
	const headings = page.getByRole('main').getByRole('heading', { level: 2 });
	await expect(headings).toHaveText([
		'Balance',
		'Spending during the month',
		'Recent',
		'Top expenses',
		'By category'
	]);

	// The original amount, never the converted one
	await items.filter({ hasText: 'Dollars' }).click();
	await expect(page.getByLabel('Amount')).toHaveValue('301.00');
	await expect(page.getByLabel('Currency')).toHaveValue('USD');
	await page.getByRole('button', { name: 'Close' }).click();

	await section(page, 'By category').getByRole('link', { name: 'Food' }).click();
	await expect(page).toHaveURL(`/transactions?period=${LAST_YEAR}-12&type=expense&primary=Food`);
	await expect(page.getByRole('main').locator('li')).toHaveCount(3);
	await page.goBack();
	await expect(items).toHaveCount(3);
});

test('the chart adds up the days and compares with the month before', async ({ page, backend }) => {
	await backend.add([
		{ tr_date: `${LAST_YEAR}-12-01`, value: 10 },
		{ tr_date: `${LAST_YEAR}-12-20`, value: 5.5 },
		{ tr_date: `${LAST_YEAR}-11-30`, value: 100 },
		{ tr_date: `${LAST_YEAR}-11-10`, value: 40 }
	]);
	await page.goto(`/?month=${LAST_YEAR}-12`);
	const lines = section(page, 'Spending during the month').locator('dl > div');
	await expect(lines).toHaveText([/1–31 December\s+15\.50/, /1–30 November\s+140\.00/]);
	const day = page.getByRole('slider', { name: 'Day of the month' });
	await day.fill('19');
	await expect(lines).toHaveText([/1–19 December\s+10\.00/, /1–19 November\s+40\.00/]);
	await expect(day).toHaveAttribute('aria-valuetext', '1–19 December');

	// The current month ends today.
	await backend.add([{ value: 7 }]);
	await page.goto('/');
	await expect(day).toHaveAttribute('max', String(new Date().getDate()));
	await expect(lines.first()).toContainText('7.00');
});
