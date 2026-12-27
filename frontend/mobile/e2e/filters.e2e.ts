import { expect, openApp, test, today, YEAR, type Page } from './fixtures.ts';

const LAST_YEAR = YEAR - 1;
const rows = (page: Page) => page.locator('main li span.font-medium');
const search = (page: Page) => page.getByRole('searchbox', { name: 'Search name or notes' });
const sheet = (page: Page) => page.getByRole('dialog', { name: 'Filters' });
const openFilters = (page: Page) =>
	page.getByRole('button', { name: 'Filters', exact: true }).click();
const pick = (page: Page, group: string, name: string) =>
	sheet(page).getByRole('radiogroup', { name: group }).getByText(name, { exact: true }).click();
const apply = (page: Page) => page.getByRole('button', { name: 'Show transactions' }).click();

test.beforeEach(async ({ page, account, backend }) => {
	await backend.categories(LAST_YEAR, 'income', ['Salary']);
	await backend.add([
		{ name: 'Now', tr_date: today(), secondary: 'Market' },
		{ name: 'Rent', tr_date: `${LAST_YEAR}-12-01`, primary: 'Old' },
		{ name: 'Pay', tr_date: `${LAST_YEAR}-12-27`, tr_type: 'income', primary: 'Salary' },
		{ name: 'Caffè', tr_date: `${LAST_YEAR}-11-30`, secondary: 'Bar', description: 'with Anna' },
		{ name: 'Pizza', tr_date: `${LAST_YEAR}-11-02` }
	]);
	await openApp(page, account);
	await page.getByRole('link', { name: 'Transactions' }).click();
	await expect(rows(page)).toHaveText(['Now', 'Pay', 'Rent', 'Caffè', 'Pizza']);
});

test('months are separated', async ({ page }) => {
	const months = page.getByRole('main').getByRole('heading', { level: 2 });
	await expect(months).toHaveCount(3);
	await expect(months.nth(1)).toHaveText(`December ${LAST_YEAR}`);
	await expect(months.nth(2)).toHaveText(`November ${LAST_YEAR}`);
});

test('the table is chosen in the settings and remembered', async ({ page }) => {
	await page.getByRole('link', { name: 'Settings' }).click();
	await expect(page.getByRole('radio', { name: 'Cards' })).toBeChecked();
	await page.getByText('Table', { exact: true }).click();
	await page.reload();
	await expect(page.getByRole('radio', { name: 'Table' })).toBeChecked();
	await page.getByRole('link', { name: 'Transactions' }).click();

	await expect(page.getByRole('table')).toHaveCount(3);
	const november = page.getByRole('table', { name: `November ${LAST_YEAR}` });
	await expect(november.getByRole('row')).toHaveCount(3); // with the titles
	const coffee = november.getByRole('row').nth(1);
	await expect(coffee.getByRole('cell')).toHaveText([
		'30',
		'Caffè',
		/Food\s+Bar/,
		'−\u00a010.00\u00a0€'
	]);

	// Anywhere on the row. force: the link lies over the cells.
	await coffee.getByRole('cell').last().click({ force: true });
	await expect(page.getByRole('heading', { name: 'Edit expense' })).toBeVisible();
	await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Caffè');
});

test('the search looks in names and notes, and survives an edit', async ({ page }) => {
	await search(page).pressSequentially('caffe');
	await expect(rows(page)).toHaveText(['Caffè']);
	await expect(search(page)).toBeFocused();
	await search(page).fill('ANNA');
	await expect(page).toHaveURL('/transactions?q=ANNA');
	await expect(rows(page)).toHaveText(['Caffè']);

	await rows(page).click();
	await page.getByLabel('Name', { exact: true }).fill('Tea');
	await page.getByRole('button', { name: 'Save' }).click();
	await expect(rows(page)).toHaveText(['Tea']);
	await expect(search(page)).toHaveValue('ANNA');

	await search(page).fill('nothing like this');
	await expect(page.getByText('No matching transactions')).toBeVisible();
	await page.getByRole('button', { name: 'Clear filters' }).click();
	await expect(rows(page)).toHaveCount(5);
	await expect(search(page)).toHaveValue('');
	await page.goBack();
	await expect(page).toHaveURL('/'); // searching added no steps
});

test('filters by month, type and category work together', async ({ page }) => {
	await openFilters(page);
	await expect(sheet(page).getByText('choose Expense or Income first')).toBeVisible();
	await pick(page, 'Period', 'Month');
	await sheet(page).getByRole('button', { name: 'Previous year' }).click();
	await sheet(page)
		.getByRole('button', { name: `November ${LAST_YEAR}` })
		.click();
	await pick(page, 'Type', 'Expense');
	// Only last year's categories
	const category = sheet(page).getByLabel('Category');
	await expect(category.locator('option')).toHaveText(['All categories', 'Food', 'Old']);
	await category.selectOption('Food');
	await sheet(page).getByLabel('Subcategory').selectOption('Bar');
	await apply(page);
	await expect(sheet(page)).toBeHidden();
	await expect(rows(page)).toHaveText(['Caffè']);

	await page.getByRole('button', { name: 'Remove filter: Bar' }).click();
	await expect(rows(page)).toHaveText(['Caffè', 'Pizza']);
	await page.reload();
	await expect(rows(page)).toHaveText(['Caffè', 'Pizza']);
	await page.getByRole('button', { name: `Remove filter: November ${LAST_YEAR}` }).click();
	await expect(rows(page)).toHaveText(['Now', 'Caffè', 'Pizza']);
	await page.getByRole('button', { name: 'Remove filter: Expense' }).click();
	await expect(rows(page)).toHaveCount(5);
	await expect(page.getByRole('button', { name: /Remove filter/ })).toHaveCount(0);
});

test('filters by year and by custom period', async ({ page }) => {
	await openFilters(page);
	await pick(page, 'Period', 'Year');
	await sheet(page).getByLabel('Year', { exact: true }).last().selectOption(String(LAST_YEAR));
	await apply(page);
	await expect(rows(page)).toHaveText(['Pay', 'Rent', 'Caffè', 'Pizza']);

	await openFilters(page);
	await pick(page, 'Period', 'Custom');
	await sheet(page).getByLabel('From').fill(`${LAST_YEAR}-12-02`);
	await sheet(page).getByLabel('To', { exact: true }).fill(`${LAST_YEAR}-11-30`);
	await apply(page);
	await expect(sheet(page).getByRole('alert')).toContainText('not after the second');
	await sheet(page).getByLabel('From').fill(`${LAST_YEAR}-11-30`);
	await sheet(page).getByLabel('To', { exact: true }).fill(`${LAST_YEAR}-12-01`);
	await apply(page);
	await expect(rows(page)).toHaveText(['Rent', 'Caffè']);
});

test('Back closes the filters without applying them', async ({ page }) => {
	await openFilters(page);
	await pick(page, 'Type', 'Income');
	await page.goBack();
	await expect(sheet(page)).toBeHidden();
	await expect(rows(page)).toHaveCount(5);
	await openFilters(page);
	await expect(
		sheet(page).getByRole('radiogroup', { name: 'Type' }).getByLabel('All')
	).toBeChecked();
	await pick(page, 'Type', 'Income');
	await apply(page);
	await expect(rows(page)).toHaveText(['Pay']);
	await page.goBack();
	await expect(page).toHaveURL('/');
});

test('a filtered list also loads completely', async ({ page, backend }) => {
	await backend.add(
		Array.from({ length: 120 }, (_, i) => ({
			name: `Many ${i}`,
			tr_date: `${LAST_YEAR}-0${1 + (i % 9)}-10`,
			secondary: 'Bar'
		}))
	);
	await page.goto(`/transactions?period=${LAST_YEAR}&type=expense&primary=Food&secondary=Bar`);
	await expect(rows(page).first()).toBeVisible();
	await expect(async () => {
		await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
		expect(await rows(page).count()).toBe(121);
	}).toPass();
	await expect(page.getByRole('status', { name: 'Loading more' })).toHaveCount(0);
});
