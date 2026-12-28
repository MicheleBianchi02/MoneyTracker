import { expect, main, openApp, panel, test, YEAR } from './fixtures.ts';

test('categories are added, renamed and deleted where they stand', async ({
	page,
	account,
	backend
}) => {
	await backend.add([{ name: 'Lunch', secondary: 'Bar' }]);
	await openApp(page, account, '/categories');
	const expenses = main(page).getByRole('region', { name: 'Expenses' });
	await expect(expenses).toContainText('3 categories');

	await expenses.getByRole('button', { name: 'Add category' }).click();
	await page.keyboard.type('food');
	await page.keyboard.press('Enter');
	await expect(expenses.getByText('A category with this name already exists.')).toBeVisible();
	await page.keyboard.press('Control+a');
	await page.keyboard.type('Pets');
	await page.keyboard.press('Enter');
	await expect(expenses.getByRole('heading', { name: 'Pets' })).toBeVisible();

	await page.getByRole('button', { name: 'Add a subcategory to Pets' }).click();
	await page.getByLabel('New subcategory of Pets').fill('Vet');
	await page.keyboard.press('Enter');
	await expect(page.getByRole('list', { name: 'Subcategories of Pets' })).toContainText('Vet');

	// The new name also appears on its transactions.
	await page.getByRole('button', { name: 'Rename Bar' }).click();
	await expect(page.getByLabel('New name')).toBeFocused();
	await page.keyboard.type('Pub');
	await page.keyboard.press('Enter');
	await expect(page.getByRole('button', { name: 'Rename Pub' })).toBeVisible();
	expect(await backend.rows()).toMatchObject([{ secondary: 'Pub' }]);

	// Esc only leaves the field.
	await page.getByRole('button', { name: 'Rename Home' }).click();
	await page.keyboard.type('Nothing');
	await page.keyboard.press('Escape');
	await expect(expenses.getByRole('heading', { name: 'Home' })).toBeVisible();

	// Used by a transaction: the backend refuses, and the reason is shown.
	const question = page.getByRole('dialog', { name: 'Delete this category?' });
	await page.getByRole('button', { name: 'Delete Pub' }).click();
	await question.getByRole('button', { name: 'Delete' }).click();
	await expect(question.getByRole('alert')).toBeVisible();
	await question.getByRole('button', { name: 'Cancel' }).click();

	await expect(page.getByRole('button', { name: 'Delete Pets' })).toBeDisabled();
	await page.getByRole('button', { name: 'Delete Vet' }).click();
	await question.getByRole('button', { name: 'Delete' }).click();
	await page.getByRole('button', { name: 'Delete Pets' }).click();
	await question.getByRole('button', { name: 'Delete' }).click();
	await expect(expenses).toContainText('3 categories');
	expect(await backend.categoryNames(YEAR)).toContain('expense Food/Pub');
});

test('an empty year is copied from the one before, and an open form notices changes', async ({
	page,
	account,
	backend
}) => {
	await openApp(page, account, '/categories');
	await page.getByRole('button', { name: 'Next year' }).click();
	await page.getByRole('button', { name: `Copy from ${YEAR}` }).click();
	await expect(page.getByRole('heading', { name: 'Food' })).toBeVisible();
	expect(await backend.categoryNames(YEAR + 1)).toEqual(await backend.categoryNames(YEAR));

	await page.getByRole('button', { name: 'Previous year' }).click();
	await expect(page).toHaveURL(`/categories?year=${YEAR}`);
	await page.getByRole('button', { name: 'New transaction' }).click();
	await expect(panel(page).getByRole('radio', { name: 'Health' })).toBeAttached();
	await page.getByRole('button', { name: 'Rename Health' }).click();
	await page.keyboard.type('Doctor');
	await page.keyboard.press('Enter');
	await expect(panel(page).getByRole('radio', { name: 'Doctor' })).toBeAttached();
	await expect(panel(page).getByRole('radio', { name: 'Health' })).toHaveCount(0);
});
