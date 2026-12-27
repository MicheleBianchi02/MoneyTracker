import { expect, test } from '@playwright/test';

test('the app shows core output and reaches the backend through the proxy', async ({ page }) => {
	await page.goto('/');
	await expect(page.getByText('1.234,50 €')).toBeVisible();
	await page.getByRole('button', { name: 'Check backend' }).click();
	await expect(page.getByRole('status')).toHaveText('Backend reachable');
});
