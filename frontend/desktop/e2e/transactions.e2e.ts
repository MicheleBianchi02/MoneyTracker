import {
	expect,
	main,
	openApp,
	panel,
	rows,
	test,
	today,
	YEAR,
	type Page,
	type Row
} from './fixtures.ts';

const amount = (page: Page) => page.getByLabel('Amount', { exact: true });
const save = (page: Page) => page.getByRole('button', { name: 'Save', exact: true });
const choose = (page: Page, name: string) =>
	panel(page)
		.locator('label', { has: page.getByRole('radio', { name, exact: true }) })
		.click();
const row = (page: Page, name: string) => rows(page).filter({ hasText: name });
const month = (page: Page, name: string) =>
	main(page).locator('section', { has: page.getByRole('heading', { name, exact: true }) });

async function openList(page: Page, account: { username: string; token: string }, query = '') {
	await openApp(page, account, `/transactions${query}`);
	await expect(page.getByRole('heading', { name: 'Transactions', exact: true })).toBeVisible();
}

test('ten expenses without touching the mouse', async ({ page, account, backend }) => {
	await openList(page, account);
	await expect(page.getByText('No transactions yet')).toBeVisible();
	await page.keyboard.press('n');
	await expect(amount(page)).toBeFocused();
	for (let index = 1; index <= 10; index++) {
		await page.keyboard.type(`${index},50`);
		await page.keyboard.press('Tab'); // currency
		await page.keyboard.press('Tab'); // category
		await page.keyboard.type('fo');
		await page.keyboard.press('Control+Enter');
		await expect(rows(page)).toHaveCount(index);
		await expect(amount(page)).toBeFocused();
		await expect(amount(page)).toHaveValue('');
	}
	await page.keyboard.press('Escape');
	await expect(panel(page)).toHaveCount(0);
	const saved = await backend.rows();
	expect(saved.map(({ value }) => value).sort((a, b) => a - b)).toEqual(
		Array.from({ length: 10 }, (_, index) => index + 1.5)
	);
	expect(saved[0]).toMatchObject({ primary: 'Food', name: 'Food', tr_date: today() });
});

test('the list starts with this year, and older years follow', async ({
	page,
	account,
	backend
}) => {
	await backend.categories(YEAR - 4, 'expense', ['Food']);
	const many = (year: number, count: number): Partial<Row>[] =>
		Array.from({ length: count }, (_, index) => ({
			name: `${year} no ${index}`,
			tr_date: `${year}-01-${String((index % 28) + 1).padStart(2, '0')}`
		}));
	await backend.add([...many(YEAR, 60), ...many(YEAR - 1, 60), ...many(YEAR - 4, 3)]);

	const requests: string[] = [];
	page.on('request', (request) => {
		const url = new URL(request.url());
		if (url.pathname === '/api/transactions/' && !url.searchParams.has('limit')) {
			requests.push(url.searchParams.get('begin_date') ?? 'everything');
		}
	});
	await openList(page, account);
	await expect(rows(page)).toHaveCount(60);
	expect(requests).toEqual([`${YEAR}-01-01`]);

	await expect(async () => {
		await page.mouse.wheel(0, 5000);
		await expect(rows(page)).toHaveCount(123, { timeout: 500 });
	}).toPass();
	// Straight to the next year with transactions.
	expect(requests).toEqual([`${YEAR}-01-01`, `${YEAR - 1}-01-01`, `${YEAR - 4}-01-01`]);
	await expect(page.getByText('There is nothing older.')).toBeVisible();
	const names = await rows(page).locator('.font-medium').allTextContents();
	expect(new Set(names).size).toBe(123);

	// A change refreshes the list without taking the older years away.
	await row(page, `${YEAR - 4} no 0`).click();
	await panel(page).getByLabel('Name', { exact: true }).fill('Renamed');
	await save(page).click();
	await expect(row(page, 'Renamed')).toBeInViewport();
	await expect(rows(page)).toHaveCount(123);
});

test('an almost empty year shows the one before at once', async ({ page, account, backend }) => {
	await backend.add([{ name: 'New' }, { name: 'Older', tr_date: `${YEAR - 1}-05-05` }]);
	await openList(page, account);
	await expect(row(page, 'Older')).toBeVisible();
});

test('daily cards or monthly tables, chosen in the settings', async ({
	page,
	account,
	backend
}) => {
	await backend.add([
		{ name: 'Rent', value: 700, primary: 'Home', secondary: 'Rent', tr_date: `${YEAR}-02-01` },
		{ name: 'Apples', value: 3, tr_date: `${YEAR}-02-10`, description: 'red ones' },
		{ name: 'Pay', value: 900, tr_type: 'income', primary: 'Salary', tr_date: `${YEAR}-02-10` },
		{ name: 'January', value: 1, tr_date: `${YEAR}-01-10` }
	]);
	await openList(page, account);
	const february = month(page, `February ${YEAR}`);
	await expect(february).toContainText('+ 900.00 €');
	await expect(february).toContainText('− 703.00 €');
	await expect(february.getByRole('list')).toHaveCount(2); // two days
	await expect(page.getByRole('table')).toHaveCount(0);

	await page.getByRole('link', { name: 'Settings' }).click();
	await page.getByText('Monthly tables').click();
	await page.getByRole('link', { name: 'Transactions' }).click();
	await expect(page.getByRole('table')).toHaveCount(2);
	const table = page.getByRole('table', { name: `February ${YEAR}` });
	await expect(table.getByRole('row').nth(1)).toContainText('10PaySalary');
	await table.getByRole('button', { name: 'Amount' }).click();
	await expect(rows(page)).toHaveText(['Pay', 'Apples', 'Rent', 'January']);
	await table.getByRole('button', { name: 'Name' }).click();
	await expect(rows(page)).toHaveText(['Apples', 'Pay', 'Rent', 'January']);
	await expect(table.getByRole('columnheader', { name: 'Name' })).toHaveAttribute(
		'aria-sort',
		'ascending'
	);
	await page.reload();
	await expect(page.getByRole('table')).toHaveCount(2);
});

test('amounts keep their own currency, and can all be shown in another', async ({
	page,
	account,
	backend
}) => {
	// Three decimals, as another client could have recorded.
	await backend.add([
		{ name: 'Taxi', value: 20.125, currency: 'USD', description: 'two\nlines', secondary: 'Bar' },
		{ name: 'Bread', value: 2 }
	]);
	await openList(page, account);
	await expect(row(page, 'Taxi')).toContainText('− 20.13 $');
	await expect(row(page, 'Taxi')).not.toContainText('€');

	await page.getByLabel('Show amounts in').selectOption('EUR');
	await expect(page).toHaveURL(/currency=EUR/);
	await expect(row(page, 'Taxi')).toContainText(/−\s[\d.]+\s€\s*20\.13\s\$/);
	await expect(row(page, 'Bread')).toHaveText(/−\s2\.00\s€\s*$/); // nothing to convert

	// The form always has the original, and saving something else leaves it alone.
	await row(page, 'Taxi').click();
	await expect(panel(page).getByLabel('Currency')).toHaveValue('USD');
	await expect(amount(page)).toHaveValue('20.13');
	await panel(page).getByLabel('Name', { exact: true }).fill('Night taxi');
	await save(page).click();
	await expect(row(page, 'Night taxi')).toBeVisible();
	const saved = (await backend.rows()).find(({ name }) => name === 'Night taxi');
	expect(saved).toMatchObject({
		value: 20.125,
		currency: 'USD',
		description: 'two\nlines',
		secondary: 'Bar'
	});
});

test('the last used currency is proposed, and a removed one is still shown', async ({
	page,
	account,
	backend
}) => {
	await openList(page, account);
	await page.keyboard.press('n');
	await expect(panel(page).getByLabel('Currency')).toHaveValue('EUR');
	await amount(page).fill('5');
	await panel(page).getByLabel('Currency').selectOption('USD');
	await choose(page, 'Health');
	await save(page).click();
	await expect(row(page, 'Health')).toContainText('− 5.00 $');
	await page.keyboard.press('n');
	await expect(panel(page).getByLabel('Currency')).toHaveValue('USD');

	await backend.call('DELETE', '/settings/currencies/?currency_code=USD');
	await page.reload();
	await expect(page.getByLabel('Show amounts in')).toHaveCount(0);
	await row(page, 'Health').click();
	await expect(panel(page).getByLabel('Currency')).toHaveValue('USD');
});

test('the categories follow the year of the date', async ({ page, account, backend }) => {
	await openList(page, account);
	await page.keyboard.press('n');
	await amount(page).fill('5');
	await choose(page, 'Food');
	await choose(page, 'Market');
	// Food exists last year too, but not Market.
	await panel(page)
		.getByLabel('Date')
		.fill(`${YEAR - 1}-03-10`);
	await expect(
		page.getByText(`The subcategory "Market" doesn't exist in ${YEAR - 1}.`)
	).toBeVisible();
	await choose(page, 'Old');
	await panel(page).getByLabel('Date').fill(today());
	await expect(page.getByText(`"Old" doesn't exist in ${YEAR}.`)).toBeVisible();

	// Next year has none yet: the form offers to copy this year's.
	await panel(page)
		.getByLabel('Date')
		.fill(`${YEAR + 1}-01-02`);
	await panel(page)
		.getByRole('button', { name: `Copy from ${YEAR}` })
		.click();
	await expect(panel(page).getByRole('radio', { name: 'Home' })).toBeAttached();
	await expect(amount(page)).toHaveValue('5');
	expect(await backend.categoryNames(YEAR + 1)).toEqual(await backend.categoryNames(YEAR));

	await panel(page)
		.getByLabel('Date')
		.fill(`${YEAR - 1}-03-10`);
	await choose(page, 'Old');
	await save(page).click();
	await expect(row(page, 'Old')).toBeVisible();
	expect(await backend.rows()).toMatchObject([{ primary: 'Old', tr_date: `${YEAR - 1}-03-10` }]);
});

test('a category can be created from the form', async ({ page, account, backend }) => {
	await openList(page, account);
	await page.keyboard.press('n');
	await amount(page).fill('8');
	await panel(page).getByRole('button', { name: 'Add category' }).click();
	const dialog = page.getByRole('dialog', { name: 'New expense category' });
	await dialog.getByLabel('Name').fill('Pets');
	await dialog.getByLabel('Name').press('Enter');
	await expect(panel(page).getByRole('radio', { name: 'Pets' })).toBeChecked();
	await save(page).click();
	await expect(row(page, 'Pets')).toBeVisible();
	expect(await backend.rows()).toMatchObject([{ primary: 'Pets', value: 8 }]);
});

test('what is missing is explained, and pressing twice saves once', async ({
	page,
	account,
	backend
}) => {
	let posts = 0;
	await page.route('/api/transactions/', async (route) => {
		if (route.request().method() === 'POST') {
			posts++;
			await new Promise((resolve) => setTimeout(resolve, 300));
		}
		await route.continue();
	});
	await openList(page, account);
	await page.keyboard.press('n');
	await expect(panel(page).getByRole('radio', { name: 'Food' })).toBeAttached();
	await save(page).click();
	await expect(page.getByText('Enter an amount above 0')).toBeVisible();
	await expect(page.getByText('Choose a category.')).toBeVisible();
	await expect(amount(page)).toBeFocused();
	await amount(page).fill('5');
	await choose(page, 'Health');
	await save(page).evaluate((button: HTMLButtonElement) => {
		button.click();
		button.click();
		button.form?.requestSubmit();
	});
	await expect(panel(page)).toHaveCount(0);
	expect(posts).toBe(1);
	expect(await backend.rows()).toHaveLength(1);
});

test('typed data is never lost without asking', async ({ page, account, backend }) => {
	await backend.add([{ name: 'Lunch' }]);
	await openList(page, account);
	await page.keyboard.press('n');
	await amount(page).fill('7');
	// Another screen: the panel comes along.
	await page.getByRole('link', { name: 'Reports' }).click();
	await expect(amount(page)).toHaveValue('7');
	await page.getByRole('link', { name: 'Transactions' }).click();

	const question = page.getByRole('dialog', { name: 'Discard what you typed?' });
	await row(page, 'Lunch').click();
	await question.getByRole('button', { name: 'Keep editing' }).click();
	await expect(amount(page)).toHaveValue('7');

	// After an error everything is still there.
	await choose(page, 'Food');
	await page.route('/api/transactions/', (route) => route.fulfill({ status: 502, body: '' }));
	await save(page).click();
	await expect(panel(page).getByRole('alert')).toHaveText("Can't reach the server.");
	await expect(amount(page)).toHaveValue('7');
	await page.unroute('/api/transactions/');

	await amount(page).press('Escape');
	await question.getByRole('button', { name: 'Discard' }).click();
	await expect(panel(page)).toHaveCount(0);
	expect(await backend.rows()).toHaveLength(1);
});

test('moving, editing and deleting with the keyboard', async ({ page, account, backend }) => {
	await backend.add([{ name: 'First' }, { name: 'Second' }]);
	await openList(page, account);
	await expect(rows(page)).toHaveCount(2);
	await page.keyboard.press('ArrowDown');
	await page.keyboard.press('ArrowDown');
	await expect(rows(page).nth(1)).toBeFocused();
	const name = await rows(page).nth(1).locator('.font-medium').innerText();
	await page.keyboard.press('Enter');
	await expect(panel(page)).toHaveAccessibleName('Edit expense');
	await page.keyboard.press('Escape');
	await expect(rows(page).nth(1)).toBeFocused();
	await page.keyboard.press('Delete');
	const question = page.getByRole('dialog', { name: 'Delete this transaction?' });
	await expect(question).toContainText(name);
	await page.keyboard.press('Escape');
	await expect(question).toBeHidden();
	await page.keyboard.press('Delete');
	await question.getByRole('button', { name: 'Delete' }).click();
	await expect(rows(page)).toHaveCount(1);
	expect((await backend.rows()).map((left) => left.name)).not.toContain(name);
});

test('filters and search live in the address', async ({ page, account, backend }) => {
	await backend.add([
		{ name: 'Beer', secondary: 'Bar', tr_date: `${YEAR - 1}-06-06` },
		{ name: 'Caffè al bar', secondary: 'Bar' },
		{ name: 'Milk', secondary: 'Market', description: 'for the coffee' },
		{ name: 'Pay', tr_type: 'income', primary: 'Salary' }
	]);
	await openList(page, account);
	await page.keyboard.press('/');
	await page.keyboard.type('caffe');
	await expect(rows(page)).toHaveCount(1);
	await page.getByLabel('Search name or notes').fill('the coffee');
	await expect(row(page, 'Milk')).toBeVisible();
	await expect(rows(page)).toHaveCount(1);
	await page.getByRole('button', { name: 'Clear filters' }).click();
	await expect(rows(page)).toHaveCount(4);

	await page.getByLabel('Type').selectOption('expense');
	await page.getByLabel('Category', { exact: true }).selectOption('Food');
	await page.getByLabel('Subcategory').selectOption('Bar');
	await expect(rows(page)).toHaveCount(2);
	await page.getByRole('button', { name: /^Period/ }).click();
	const period = page.getByRole('dialog', { name: 'Period' });
	await period.getByText('Month', { exact: true }).click();
	await period.getByRole('button', { name: 'Previous year' }).click();
	await period.getByRole('button', { name: `June ${YEAR - 1}` }).click();
	await expect(rows(page)).toHaveCount(1);
	await expect(page).toHaveURL(
		`/transactions?period=${YEAR - 1}-06&type=expense&primary=Food&secondary=Bar`
	);
	await page.reload();
	await expect(row(page, 'Beer')).toBeVisible();
	await expect(page.getByLabel('Subcategory')).toHaveValue('Bar');
	await page.getByLabel('Search name or notes').fill('nothing like this');
	await expect(page.getByText('No matching transactions')).toBeVisible();
});
