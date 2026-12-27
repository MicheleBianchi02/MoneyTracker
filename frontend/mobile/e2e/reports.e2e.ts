import { expect, openApp, test, YEAR, type Page } from './fixtures.ts';

const LAST_YEAR = YEAR - 1;
const section = (page: Page, name: string | RegExp) =>
	page.locator('section', { has: page.getByRole('heading', { name }) });
const total = (page: Page) =>
	section(page, /^(Spent|Earned) in/)
		.locator('p')
		.first();
const categories = (page: Page) => section(page, 'By category');
const month = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
/** "1,234.50 €" -> 1234.5 */
const read = (text: string) => Number(text.replace(/[^\d.]/g, ''));
const sum = (texts: string[]) => texts.reduce((all, text) => all + read(text), 0);

test.beforeEach(async ({ page, account, backend }) => {
	await backend.categories(LAST_YEAR, 'income', ['Salary']);
	await backend.add([
		{ tr_date: `${LAST_YEAR}-01-01`, value: 100.1, secondary: 'Bar', name: 'New year' },
		{ tr_date: `${LAST_YEAR}-03-31`, value: 1000.25, primary: 'Old', name: 'March' },
		{ tr_date: `${LAST_YEAR}-03-05`, value: 50, name: 'Snack' },
		{ tr_date: `${LAST_YEAR}-03-06`, value: 30, currency: 'USD', secondary: 'Bar', name: 'Beer' },
		{ tr_date: `${LAST_YEAR}-12-31`, value: 0.99, name: 'Candy' },
		{ tr_date: `${LAST_YEAR}-03-10`, value: 2000, tr_type: 'income', primary: 'Salary' },
		{ tr_date: `${YEAR}-01-01`, value: 7 }
	]);
	await openApp(page, account);
	await page.getByRole('link', { name: 'Reports' }).click();
	await expect(total(page)).toHaveText('7.00\u00a0€');
	await page.getByRole('button', { name: 'Previous year' }).click();
	await expect(page.getByRole('heading', { name: `Spent in ${LAST_YEAR}` })).toBeVisible();
});

test('months, categories and the backend agree on the total', async ({ page, backend }) => {
	const balance = await backend.call<{ tot_expense: number }>(
		'GET',
		`/transactions/balance/?to_currency=EUR&begin_date=${LAST_YEAR}-01-01&end_date=${LAST_YEAR}-12-31`
	);
	expect(read(await total(page).innerText())).toBeCloseTo(balance.tot_expense, 1);
	const cells = await page.getByRole('cell').allInnerTexts();
	expect(cells).toHaveLength(12);
	expect(sum(cells)).toBeCloseTo(balance.tot_expense, 1);
	const rows = categories(page).locator(
		'ul > li .font-semibold.tabular-nums, ul > li .font-semibold > .tabular-nums'
	);
	await expect(rows).toHaveCount(2);
	expect(sum(await rows.allInnerTexts())).toBeCloseTo(balance.tot_expense, 1);
	await expect(categories(page).getByRole('listitem').first()).toContainText('Old');
});

test('a month filters the categories without asking the backend again', async ({ page }) => {
	const requests: string[] = [];
	page.on('request', (request) => {
		if (request.url().includes('/api/')) requests.push(request.url());
	});
	await month(page, 'January').click();
	await expect(page.getByRole('heading', { name: `Spent in January ${LAST_YEAR}` })).toBeVisible();
	await expect(total(page)).toHaveText('100.10\u00a0€');
	await expect(month(page, 'January')).toHaveAttribute('aria-pressed', 'true');
	await expect(categories(page).getByRole('listitem')).toHaveCount(1);
	await expect(categories(page)).toContainText('100%');

	await month(page, 'February').click();
	await expect(page.getByText(`There are no expenses in February ${LAST_YEAR}.`)).toBeVisible();
	await month(page, 'February').click(); // again: the whole year
	await expect(page.getByRole('heading', { name: `Spent in ${LAST_YEAR}` })).toBeVisible();
	await month(page, 'December').click();
	await page.getByRole('button', { name: `Show all of ${LAST_YEAR}` }).click();
	await expect(categories(page).getByRole('listitem')).toHaveCount(2);
	expect(requests).toEqual([]);
});

test('from a category to its transactions, and back to the same place', async ({ page }) => {
	await month(page, 'March').click();
	await categories(page).getByRole('button', { name: 'Food' }).click();
	const inside = page.getByRole('list', { name: 'Subcategories of Food' });
	await expect(inside).toContainText('No subcategory');
	await inside.getByRole('link', { name: 'Bar' }).click();
	await expect(page).toHaveURL(
		`/transactions?period=${LAST_YEAR}-03&type=expense&primary=Food&secondary=Bar`
	);
	const list = page.getByRole('main').getByRole('listitem');
	await expect(list).toHaveCount(1);
	await expect(list).toContainText('Beer');

	await page.goBack();
	await expect(inside).toBeVisible();
	await expect(month(page, 'March')).toHaveAttribute('aria-pressed', 'true');
	await inside.getByRole('link', { name: 'See transactions' }).click();
	await expect(list).toHaveCount(2);

	// A category without subcategories has nothing to open.
	await page.goBack();
	await month(page, 'March').click();
	await categories(page).getByRole('link', { name: 'Old' }).click();
	await expect(page).toHaveURL(`/transactions?period=${LAST_YEAR}&type=expense&primary=Old`);
});

test('income, currency and month survive a reload', async ({ page, backend }) => {
	await page.getByText('Income', { exact: true }).click();
	await expect(page.getByRole('heading', { name: `Earned in ${LAST_YEAR}` })).toBeVisible();
	await month(page, 'March').click();
	await page.getByLabel('Currency of this screen').selectOption('USD');
	await expect(total(page)).toContainText('$');
	await page.reload();
	await expect(page.getByRole('heading', { name: `Earned in March ${LAST_YEAR}` })).toBeVisible();
	const { tot_income } = await backend.call<{ tot_income: number }>(
		'GET',
		`/transactions/balance/?to_currency=USD&begin_date=${LAST_YEAR}-03-01&end_date=${LAST_YEAR}-03-31`
	);
	expect(read(await total(page).innerText())).toBeCloseTo(tot_income, 1);
	await expect(categories(page).getByRole('link', { name: 'Salary' })).toContainText('100%');

	await page.getByRole('link', { name: 'Reports' }).click(); // the tab starts again
	await expect(page.getByRole('heading', { name: `Spent in ${YEAR}` })).toBeVisible();
});

test('an empty year, an odd address and an error', async ({ page }) => {
	await page.goto(`/reports?year=${YEAR - 4}&month=13`);
	await expect(page.getByText(`There are no expenses in ${YEAR - 4}.`)).toBeVisible();
	await page.route('/api/transactions/summary/**', (route) => route.abort());
	await page.goto('/reports?year=abc&type=x&currency=GBP');
	await expect(page.getByText("Can't reach the server.")).toBeVisible();
	await page.unroute('/api/transactions/summary/**');
	await page.getByRole('button', { name: 'Try again' }).click();
	await expect(page.getByRole('heading', { name: `Spent in ${YEAR}` })).toBeVisible();
});

test('the chart can show one category or subcategory, the table all of them', async ({
	page,
	backend
}) => {
	const requests: string[] = [];
	page.on('request', (request) => {
		if (request.url().includes('/api/')) requests.push(request.url());
	});
	const chart = page.getByLabel('Shown in the chart');
	const options = chart.getByRole('option');
	await expect(options).toHaveText([
		'All categories',
		'Old',
		'Food',
		'Food · Bar',
		'Food · No subcategory'
	]);
	const table = await categories(page).innerText();
	await chart.focus();
	await chart.selectOption('Food · No subcategory');
	await expect(total(page)).toHaveText('50.99\u00a0€');
	await expect(chart).toBeFocused();
	expect(sum(await page.getByRole('cell').allInnerTexts())).toBeCloseTo(50.99, 5);
	expect(await categories(page).innerText()).toBe(table);

	await month(page, 'December').click();
	await expect(total(page)).toHaveText('0.99\u00a0€');
	await page.reload();
	await expect(total(page)).toHaveText('0.99\u00a0€');
	await expect(chart.locator('option:checked')).toHaveText('Food · No subcategory');
	await page.getByRole('button', { name: `Show all of ${LAST_YEAR}` }).click();
	requests.length = 0;

	await chart.selectOption('Food · Bar');
	const { tot_expense } = await backend.call<{ tot_expense: number }>(
		'GET',
		`/transactions/balance/?to_currency=EUR&begin_date=${LAST_YEAR}-01-01&end_date=${LAST_YEAR}-12-31`
	);
	const others = 1000.25 + 50 + 0.99;
	expect(read(await total(page).innerText())).toBeCloseTo(tot_expense - others, 1);
	expect(requests).toEqual([]);

	// Another year keeps the category, to compare them, also if it has none of it.
	await page.getByRole('button', { name: 'Next year' }).click();
	await expect(page.getByRole('heading', { name: `Spent in ${YEAR}` })).toBeVisible();
	await expect(total(page)).toHaveText('0.00\u00a0€');
	await expect(chart.locator('option:checked')).toHaveText('Food · Bar');
	await chart.selectOption('All categories');
	await expect(total(page)).toHaveText('7.00\u00a0€');
	await expect(page).toHaveURL('/reports');

	// Income has categories of its own.
	await page.getByRole('button', { name: 'Previous year' }).click();
	await chart.selectOption('Old');
	await expect(total(page)).toHaveText('1,000.25\u00a0€');
	await page.getByText('Income', { exact: true }).click();
	await expect(options).toHaveText(['All categories', 'Salary']);
	await expect(total(page)).toHaveText('2,000.00\u00a0€');
});

test('the first choice after opening the tab asks nothing again', async ({ page }) => {
	await page.getByRole('link', { name: 'Reports' }).click();
	await expect(total(page)).toHaveText('7.00\u00a0€');
	const requests: string[] = [];
	page.on('request', (request) => {
		if (request.url().includes('/api/')) requests.push(request.url());
	});
	await month(page, 'January').click();
	await expect(page.getByRole('heading', { name: `Spent in January ${YEAR}` })).toBeVisible();
	await page.getByLabel('Shown in the chart').selectOption('Food');
	await expect(page).toHaveURL('/reports?month=1&primary=Food');
	expect(requests).toEqual([]);
});

test('all years, and from there one of them', async ({ page, backend }) => {
	await page.getByText('All years', { exact: true }).click();
	await expect(page.getByRole('heading', { name: `Spent in ${LAST_YEAR}–${YEAR}` })).toBeVisible();
	const { tot_expense } = await backend.call<{ tot_expense: number }>(
		'GET',
		'/transactions/balance/?to_currency=EUR'
	);
	expect(read(await total(page).innerText())).toBeCloseTo(tot_expense, 1);
	const cells = await page.getByRole('cell').allInnerTexts();
	expect(cells).toHaveLength(2);
	expect(cells[1]).toBe('7.00\u00a0€');
	expect(sum(cells)).toBeCloseTo(tot_expense, 1);

	// Food has another id in each year, but it is one category here and in the list.
	const food = categories(page).getByRole('button', { name: 'Food' });
	await expect(food).toHaveCount(1);
	await food.click();
	await page.getByRole('link', { name: 'See transactions' }).click();
	await expect(page).toHaveURL('/transactions?type=expense&primary=Food');
	await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(5);
	await page.goBack();
	await expect(page.getByRole('link', { name: 'See transactions' })).toBeVisible();

	await page.getByLabel('Shown in the chart').selectOption('Food');
	await page.getByRole('button', { name: String(LAST_YEAR), exact: true }).click();
	await expect(page).toHaveURL(`/reports?year=${LAST_YEAR}&primary=Food`);
	await expect(page.getByRole('heading', { name: `Spent in ${LAST_YEAR}` })).toBeVisible();
	await page.goBack();
	await expect(page).toHaveURL('/reports?view=years&primary=Food');
});

test('a range of years and a comparison of two categories', async ({ page }) => {
	// Real transactions this old would need exchange rates from the internet.
	const years = Array.from({ length: 25 }, (_, index) => 2001 + index);
	const amounts = (base: number) =>
		Object.fromEntries(years.map((year) => [`${year}-05`, base + year - 2000]));
	const summary = { Food: { Bar: amounts(100), 'N/A': amounts(0) }, Home: { 'N/A': amounts(500) } };
	const requests: string[] = [];
	await page.route('/api/transactions/summary/**', (route) => {
		requests.push(route.request().url());
		return route.fulfill({ json: { summary, is_valid: true } });
	});
	await page.getByText('All years', { exact: true }).click();
	await expect(page.getByRole('heading', { name: 'Spent in 2001–2025' })).toBeVisible();
	await page.getByLabel('From').selectOption('2020');
	await page.getByLabel('To').selectOption('2021');
	await expect(page.getByLabel('From').getByRole('option')).toHaveCount(21); // up to 2021
	await expect(total(page)).toHaveText('1,323.00\u00a0€');
	await expect(categories(page)).toContainText('1,041.00');

	await expect(page.getByLabel('Compare with')).toHaveCount(0);
	await page.getByLabel('Shown in the chart').selectOption('Food');
	await page.getByLabel('Compare with').selectOption('Home');
	const legend = section(page, 'Spent in 2020–2021').locator('dl > div');
	await expect(legend).toHaveText([/Food\s*282\.00/, /Home\s*1,041\.00/]);
	await expect(page.getByRole('row').last()).toHaveText(/2021\s*142\.00\s*€\s*521\.00\s*€/);
	await page.reload();
	await expect(legend).toHaveCount(2);
	expect(requests).toHaveLength(2); // only opening and reloading

	// A category compared with itself is no comparison.
	await page.getByLabel('Shown in the chart').selectOption('Home');
	await expect(legend).toHaveCount(0);
	await expect(total(page)).toHaveText('1,041.00\u00a0€');
	await expect(page.getByLabel('Compare with')).toHaveValue('-1');

	await page.goto('/reports?view=years&from=1990&to=1980'); // out of range
	await expect(page.getByRole('heading', { name: 'Spent in 2001' })).toBeVisible();
	await page.route('/api/transactions/summary/**', (route) =>
		route.fulfill({ json: { summary: {}, is_valid: true } })
	);
	await page.getByText('Income', { exact: true }).click();
	await expect(page.getByText('There is no income yet.')).toBeVisible();
});
