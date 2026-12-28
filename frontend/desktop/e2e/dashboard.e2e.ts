import { expect, main, openApp, panel, test, YEAR } from './fixtures.ts';

const pad = (value: number) => String(value).padStart(2, '0');
const amountText = (value: number) =>
	value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
type Balance = { tot_income: number; tot_expense: number };

test('the totals are those of the backend, also for an empty month', async ({
	page,
	account,
	backend
}) => {
	const last = `${YEAR - 1}`;
	await backend.categories(YEAR - 1, 'income', ['Salary']);
	await backend.add([
		{ value: 1234.5, tr_type: 'income', primary: 'Salary', tr_date: `${last}-05-31` },
		{ value: 20.25, tr_date: `${last}-05-01` },
		{ value: 30, currency: 'USD', tr_date: `${last}-05-15` },
		{ value: 7.77, tr_date: `${last}-06-30` }
	]);
	for (const [month, name] of [
		[5, 'May'],
		[6, 'June'],
		[7, 'July']
	] as const) {
		const days = new Date(YEAR - 1, month, 0).getDate();
		const balance = await backend.call<Balance>(
			'GET',
			`/transactions/balance/?to_currency=EUR&begin_date=${last}-${pad(month)}-01&end_date=${last}-${pad(month)}-${days}`
		);
		await openApp(page, account, `/?month=${last}-${pad(month)}`);
		await expect(page.getByRole('heading', { level: 1 })).toHaveText(`${name} ${last}`);
		const card = (title: string) =>
			main(page).locator('section', {
				has: page.getByRole('heading', { name: title, exact: true })
			});
		await expect(card('Income')).toContainText(amountText(balance.tot_income));
		await expect(card('Expenses')).toContainText(amountText(balance.tot_expense));
		await expect(card('Balance')).toContainText(
			amountText(Math.abs(balance.tot_income - balance.tot_expense))
		);
	}
	await expect(page.getByText(`There are no transactions in July ${last}.`)).toBeVisible();
});

test('the month changes with the arrows, and everything leads somewhere', async ({
	page,
	account,
	backend
}) => {
	await backend.categories(YEAR - 1, 'expense', ['Food/Market']);
	await backend.add([
		{ name: 'Weekly shop', value: 50, secondary: 'Market', tr_date: `${YEAR - 1}-05-10` },
		{ name: 'Coffee', value: 2, secondary: 'Bar', tr_date: `${YEAR - 1}-05-10` },
		{ name: 'Rent', value: 700, primary: 'Old', tr_date: `${YEAR - 1}-04-03` }
	]);
	await openApp(page, account, `/?month=${YEAR - 1}-06`);
	await expect(page.getByText('Nothing here yet')).toBeVisible();
	await page.keyboard.press('ArrowLeft');
	await expect(page.getByRole('heading', { level: 1 })).toHaveText(`May ${YEAR - 1}`);
	await expect(page.getByText('− 648.00 € than April')).toBeVisible();

	// Quick presses all count.
	for (let press = 0; press < 5; press++) await page.keyboard.press('ArrowLeft');
	for (let press = 0; press < 5; press++) await page.keyboard.press('ArrowRight');
	await expect(page).toHaveURL(`/?month=${YEAR - 1}-05`);
	await expect(page.getByText('− 648.00 € than April')).toBeVisible();

	// The chart's day, with the keyboard.
	const day = page.getByRole('slider', { name: 'Day of the month' });
	await day.focus();
	await page.keyboard.press('Home');
	await expect(day).toHaveAttribute('aria-valuetext', '1 May');
	await expect(page.getByRole('heading', { level: 1 })).toHaveText(`May ${YEAR - 1}`);

	await main(page)
		.getByRole('button', { name: /Weekly shop/ })
		.first()
		.click();
	await expect(panel(page).getByLabel('Amount', { exact: true })).toHaveValue('50.00');
	await page.keyboard.press('Escape');

	await main(page).getByRole('link', { name: /Food/ }).click();
	await expect(page).toHaveURL(`/transactions?period=${YEAR - 1}-05&type=expense&primary=Food`);
	await page.goBack();
	await expect(page.getByRole('heading', { level: 1 })).toHaveText(`May ${YEAR - 1}`);
});
