import { expect, logIn, main, openApp, PASSWORD, test, type Page } from './fixtures.ts';

type Setting = { name: string; value: unknown };
const rootSize = (page: Page) =>
	page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));

test('theme, text size, number format and currencies are saved', async ({
	page,
	account,
	backend
}) => {
	const saved = async (name: string) =>
		(await backend.call<Setting[]>('GET', '/settings/')).find((item) => item.name === name)?.value;
	await backend.add([{ value: 1234.5 }]);
	await openApp(page, account, '/settings');

	await page.getByText('Dark', { exact: true }).click();
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'mt-dark');
	await expect.poll(() => saved('theme')).toBe('dark');

	const before = await rootSize(page);
	for (let press = 0; press < 3; press++) {
		await page.getByRole('button', { name: 'Larger text' }).click();
	}
	await expect.poll(() => saved('font_size')).toBe(14);
	expect(await rootSize(page)).toBeCloseTo((before * 14) / 11, 1);

	await page.getByLabel('Number format').selectOption({ label: '1.000,00' });
	await expect.poll(() => saved('value_format')).toBe('dot_comma');

	await page.getByLabel('Add a currency').selectOption('GBP');
	await page.getByRole('button', { name: 'Add', exact: true }).click();
	await page.getByRole('button', { name: 'Remove USD' }).click();
	await expect(page.getByRole('list', { name: 'Other currencies' })).toHaveText(/^\s*GBP[^A-Z]*/);
	await page.getByLabel('Main currency').selectOption('GBP');
	await expect.poll(() => saved('default_currency')).toBe('GBP');

	await page.reload();
	expect(await rootSize(page)).toBeCloseTo((before * 14) / 11, 1);
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'mt-dark');
	await page.getByRole('link', { name: 'Transactions' }).click();
	await expect(main(page).locator('[data-transaction]')).toContainText('− 1.234,50 €');
});

test('the password and the username can be changed, and the account deleted', async ({
	page,
	account,
	backend
}) => {
	expect(backend).toBeTruthy();
	await openApp(page, account, '/settings');
	await page.getByRole('button', { name: 'Change password' }).click();
	const dialog = page.getByRole('dialog');
	await dialog.getByLabel('Current password').fill('wrong-password');
	await dialog.getByLabel('New password').fill('another-password');
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(dialog.getByRole('alert')).toBeVisible();
	await dialog.getByLabel('Current password').fill(PASSWORD);
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(dialog).toHaveCount(0);

	await page.getByRole('button', { name: 'Change username' }).click();
	const renamed = `${account.username}-new`;
	await dialog.getByLabel('New username').fill(renamed);
	await dialog.getByRole('button', { name: 'Save' }).click();
	await expect(page.getByText(`Logged in as ${renamed}`)).toBeVisible();

	await page.getByRole('button', { name: 'Log out' }).click();
	await logIn(page, renamed, 'another-password');
	await page.getByRole('link', { name: 'Settings' }).click();
	await page.getByRole('button', { name: 'Delete account' }).click();
	await dialog.getByLabel('Current password').fill('another-password');
	await dialog.getByRole('button', { name: 'Delete everything' }).click();
	await expect(page).toHaveURL('/login');
	await logIn(page, renamed, 'another-password');
	await expect(page.getByRole('alert')).toHaveText('Wrong username or password.');
});

for (const size of [8, 18]) {
	test(`no screen breaks with text size ${size}`, async ({ page, account, backend }) => {
		await backend.call('POST', '/settings/', { setting_name: 'font_size', value: size });
		await backend.add([
			{ name: 'A name that is quite long for one row of the list', value: 1234567.89 },
			{ value: 7654321, tr_type: 'income', primary: 'Salary' }
		]);
		for (const path of [
			'/',
			'/transactions',
			'/reports',
			'/reports?type=both',
			'/categories',
			'/settings'
		]) {
			await openApp(page, account, path);
			await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
			await expect(page.locator('[aria-busy=true]')).toHaveCount(0);
			for (const withPanel of [false, true]) {
				if (withPanel) await page.keyboard.press('n');
				// Everything below may scroll, but nothing sticks out sideways.
				expect(
					await page.evaluate(() => {
						const area = document.querySelector('main');
						return document.documentElement.scrollWidth > innerWidth || !area
							? 'page'
							: area.scrollWidth > area.clientWidth + 1 && 'main';
					}),
					`${path} ${withPanel ? 'with' : 'without'} panel`
				).toBe(false);
			}
		}
	});
}
