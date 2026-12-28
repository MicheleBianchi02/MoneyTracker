import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { expect, PASSWORD, test } from './fixtures.ts';

const ROOT = path.resolve(import.meta.dirname, '../../..');
const PORT = 4175;
const ADDRESS = `http://127.0.0.1:${PORT}`;

/** A copy of its own: the other tests still need theirs. */
function start(folder: string) {
	return spawn(
		path.join(ROOT, '.venv/bin/python'),
		['-m', 'moneytracker.desktop', '--no-browser', '--port', String(PORT)],
		{
			cwd: ROOT,
			env: {
				...process.env,
				PYTHONPATH: path.join(ROOT, 'src'),
				XDG_DATA_HOME: path.join(folder, 'data'),
				XDG_CONFIG_HOME: path.join(folder, 'config'),
				XDG_STATE_HOME: path.join(folder, 'state')
			}
		}
	);
}

test('a new user signs up during the first start, and Quit ends the program', async ({ page }) => {
	test.setTimeout(120_000); // it downloads the currencies and the exchange rates

	const folder = mkdtempSync(path.join(tmpdir(), 'mt-launcher-'));
	const app = start(folder);
	const ended = new Promise((resolve) => app.once('exit', resolve));
	try {
		await expect(async () => {
			await page.goto(`${ADDRESS}/signup`);
		}).toPass();
		await page.getByLabel('Username').fill('new-user');
		await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
		await page.getByRole('button', { name: 'Create account' }).click();

		// The list of currencies may still be empty: the page waits for it.
		await expect(page.getByLabel('Main currency')).toHaveValue('EUR', { timeout: 60_000 });
		await page.getByRole('button', { name: 'Continue' }).click();
		await page.getByRole('button', { name: 'Save categories' }).click();
		await expect(page).toHaveURL(`${ADDRESS}/`);

		// The first transaction, possibly before the exchange rates have been downloaded.
		await page.keyboard.press('n');
		await page.getByLabel('Amount').fill('12.5');
		await page.getByText('Health', { exact: true }).click();
		await page.getByRole('button', { name: 'Save', exact: true }).click();
		await expect(page.getByRole('main')).toContainText('12.50', { timeout: 60_000 });
		await expect(page.getByRole('main').getByRole('alert')).toHaveCount(0);

		await page.getByRole('button', { name: 'Quit' }).click();
		await page
			.getByRole('dialog', { name: 'Quit MoneyTracker?' })
			.getByRole('button', { name: 'Quit' })
			.click();
		await expect(page.getByText('MoneyTracker is closed')).toBeVisible();
		expect(await ended).toBe(0);
	} finally {
		app.kill();
		await ended;
		rmSync(folder, { recursive: true, force: true });
	}
});
