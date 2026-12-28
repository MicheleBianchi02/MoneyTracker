import { expect, main, openApp, rows, test, YEAR, type Backend, type Page } from './fixtures.ts';

const LAST = YEAR - 1;
const table = (page: Page, name = /Expenses by category/) => page.getByRole('table', { name });
/** The amounts of a row, without the average. */
const amounts = (page: Page, name: string, within = table(page)) =>
	within
		.getByRole('row', { name: new RegExp(`^${name}`) })
		.getByRole('cell')
		.allInnerTexts()
		.then((texts) =>
			texts.slice(0, -1).map((text) => Number(text.replace(/[^\d.−]/g, '').replace('−', '-')))
		);
const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
const bars = (page: Page) =>
	page.getByRole('group', { name: 'Choose a month' }).getByRole('button');

async function prepare(backend: Backend) {
	await backend.categories(LAST, 'income', ['Salary']);
	await backend.categories(LAST, 'expense', ['Food/Market', 'Home/Rent', 'Unused/Nothing']);
	await backend.add([
		{ value: 100.5, secondary: 'Market', tr_date: `${LAST}-01-10` },
		{ value: 40.25, secondary: 'Bar', tr_date: `${LAST}-01-10` },
		{ value: 9, tr_date: `${LAST}-01-31` }, // directly on the category
		{ value: 60, secondary: 'Market', tr_date: `${LAST}-03-01` },
		{ value: 500, primary: 'Home', secondary: 'Rent', tr_date: `${LAST}-03-05` },
		{ value: 30, currency: 'USD', primary: 'Home', secondary: 'Rent', tr_date: `${LAST}-12-31` },
		{ value: 1000, tr_type: 'income', primary: 'Salary', tr_date: `${LAST}-01-27` },
		{ value: 77, tr_date: `${YEAR}-01-01` }
	]);
}

test('table, charts and backend agree', async ({ page, account, backend }) => {
	await prepare(backend);
	const { tot_expense } = await backend.call<{ tot_expense: number }>(
		'GET',
		`/transactions/balance/?to_currency=EUR&begin_date=${LAST}-01-01&end_date=${LAST}-12-31`
	);
	await openApp(page, account, `/reports?year=${LAST}`);
	const total = await amounts(page, 'Total');
	expect(total).toHaveLength(13);
	expect(total[12]).toBeCloseTo(tot_expense, 2);
	expect(sum(total.slice(0, 12))).toBeCloseTo(tot_expense, 1);
	const food = await amounts(page, 'Food');
	const home = await amounts(page, 'Home');
	expect((food[12] ?? 0) + (home[12] ?? 0)).toBeCloseTo(tot_expense, 1);

	// The bars say the same as the total row.
	for (const [index, name] of ['January', 'February', 'March'].entries()) {
		await expect(bars(page).nth(index)).toHaveAccessibleName(
			`${name} ${LAST}: ${total[index]?.toFixed(2)}\u00a0€`
		);
	}

	// Subcategories add up to their category, with what was recorded directly on it.
	await expect(table(page).getByText('No subcategory')).toHaveCount(0);
	await table(page).getByRole('button', { name: 'Food' }).click();
	const parts = await Promise.all(
		['Market', 'Bar', 'No subcategory'].map((name) => amounts(page, name))
	);
	expect(sum(parts.map((values) => values[0] ?? 0))).toBeCloseTo(food[0] ?? 0, 2);
	expect(parts[2]?.[0]).toBe(9);

	// Categories without amounts have a row, unless hidden.
	await expect(table(page).getByText('Unused')).toBeVisible();
	await page.getByLabel('Hide categories without amounts').check();
	await expect(table(page).getByText('Unused')).toHaveCount(0);
});

test('choosing a month and a category connects everything', async ({ page, account, backend }) => {
	await prepare(backend);
	await openApp(page, account, `/reports?year=${LAST}`);
	await bars(page).nth(2).click();
	await expect(page).toHaveURL(`/reports?year=${LAST}&month=3`);
	await expect(page.getByRole('heading', { name: `Spent in March ${LAST}` })).toBeVisible();
	const legend = main(page).locator('li', { has: page.getByTitle(/^Show only/) });
	await expect(legend).toHaveText([/Home\s*500\.00\s€\s*89%/, /Food\s*60\.00\s€\s*11%/]);

	await legend.getByRole('button', { name: /Food/ }).click();
	await expect(page.getByRole('heading', { name: `Spent in March ${LAST} · Food` })).toBeVisible();
	await expect(bars(page).nth(2)).toHaveAccessibleName(`March ${LAST}: 60.00\u00a0€`);
	await expect(page.getByRole('heading', { name: 'Spending day by day · Food' })).toBeVisible();
	await page.reload();
	await expect(bars(page).nth(2)).toHaveAttribute('aria-pressed', 'true');

	await page.getByRole('button', { name: 'Show all categories' }).click();
	await page.getByRole('button', { name: `Show all of ${LAST}` }).click();
	await expect(page).toHaveURL(`/reports?year=${LAST}`);
	await expect(page.getByText(/^Highest day: .* 5 March \d+, 500\.00\s€\.$/)).toBeVisible();
});

test('an amount leads to its transactions, and Back returns to the same place', async ({
	page,
	account,
	backend
}) => {
	await prepare(backend);
	await openApp(page, account, `/reports?year=${LAST}`);
	await page.getByLabel('Subcategories').check();
	const link = table(page).getByTitle(`See the transactions of Market, January ${LAST}`);
	await link.scrollIntoViewIfNeeded();
	const before = await page.evaluate(() => scrollY);
	expect(before).toBeGreaterThan(0);
	await link.click();
	await expect(page).toHaveURL(
		`/transactions?period=${LAST}-01&type=expense&primary=Food&secondary=Market`
	);
	await expect(rows(page)).toHaveCount(1);
	await page.goBack();
	await expect(link).toBeVisible();
	await expect.poll(() => page.evaluate(() => scrollY)).toBeCloseTo(before, -1);
});

test('both types show what is left, and years can be compared and opened', async ({
	page,
	account,
	backend
}) => {
	await prepare(backend);
	await openApp(page, account, `/reports?year=${LAST}&type=both`);
	const expenses = table(page);
	const [income, spent, left] = [
		await amounts(page, 'Total', table(page, /Income by category/)),
		await amounts(page, 'Total', expenses),
		await amounts(page, 'Left', expenses)
	];
	for (const [index, value] of left.entries()) {
		expect(value).toBeCloseTo((income[index] ?? 0) - (spent[index] ?? 0), 1);
	}
	expect(left[2]).toBe(-560);

	await page.getByText('Expenses', { exact: true }).first().click();
	await page.getByText('Years', { exact: true }).click();
	await expect(table(page).getByRole('columnheader')).toHaveText([
		'Category',
		String(LAST),
		String(YEAR),
		'Total',
		'Average'
	]);
	await page.getByLabel('Category', { exact: true }).selectOption({ label: 'Food' });
	await page.getByLabel('Compare with').selectOption({ label: 'Home · Rent' });
	const years = page.getByRole('group', { name: 'Open a year' }).getByRole('button');
	await expect(years.nth(1)).toHaveAccessibleName(/Food.*77\.00.*Home · Rent.*0\.00/);
	await years.first().click();
	await expect(page).toHaveURL(`/reports?year=${LAST}&primary=Food`);
	await page.goBack();
	await expect(years).toHaveCount(2);
});

test('sorting, and a year without anything', async ({ page, account, backend }) => {
	await prepare(backend);
	await openApp(page, account, `/reports?year=${LAST}`);
	const names = () => table(page).locator('tbody th').allInnerTexts();
	expect(await names()).toEqual(['Food', 'Home', 'Old', 'Unused']);
	await table(page).getByRole('button', { name: 'Total' }).click();
	expect((await names()).slice(0, 2)).toEqual(['Home', 'Food']);
	await page.getByRole('button', { name: 'Previous year' }).click();
	await expect(page.getByText(`There are no expenses in ${LAST - 1}.`)).toBeVisible();
	await page.getByText('Both', { exact: true }).click();
	await expect(page.getByText(`There are no transactions in ${LAST - 1}.`)).toBeVisible();
});
