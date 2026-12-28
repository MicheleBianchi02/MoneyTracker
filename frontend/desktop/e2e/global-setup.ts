import { request, type FullConfig } from '@playwright/test';

/**
 * On a new database, the backend first downloads the currencies and the exchange rates,
 * and those of an earlier year when that year is used for the first time. Waits for all
 * of it, so that no test has to. The test of the first start uses a database of its own.
 */
export default async function setup(config: FullConfig) {
	const baseURL = config.projects[0]?.use.baseURL;
	const account = { username: `e2e-setup-${Date.now()}`, password: 'e2e-password' };
	const anonymous = await request.newContext({ baseURL });
	const signUp = await anonymous.post('/api/users/', { data: account });
	const { access_token } = (await signUp.json()) as { access_token: string };
	const api = await request.newContext({
		baseURL,
		extraHTTPHeaders: { Authorization: `Bearer ${access_token}` },
		timeout: 120_000
	});

	async function until(what: string, isReady: () => Promise<boolean>) {
		for (let second = 0; second < 120; second++) {
			if (await isReady()) return;
			await new Promise((resolve) => setTimeout(resolve, 1000));
		}
		throw new Error(`${what} did not arrive. Is there an internet connection?`);
	}

	await until('The currencies', async () => {
		const response = await api.get('/api/settings/currencies/available/');
		return ((await response.json()) as unknown[]).length > 0;
	});
	await api.post('/api/settings/currencies/', { data: '"EUR"' });
	const thisYear = new Date().getFullYear();
	for (const year of [thisYear, thisYear - 1, thisYear - 2]) {
		const names = { year, category_type: 'expense', primary: 'Food', secondary: null };
		await api.post('/api/categories/', { data: [names] });
		const row = { tr_type: 'expense', primary: 'Food', secondary: null, name: '', description: '' };
		const added = await api.post('/api/transactions/', {
			data: [{ ...row, tr_date: `${year}-01-10`, value: 1, currency: 'EUR' }]
		});
		if (!added.ok()) throw new Error(`Adding a transaction of ${year}: ${await added.text()}`);
	}
	await until('The exchange rates', async () =>
		(await api.get('/api/transactions/?to_currency=USD')).ok()
	);
	await api.delete('/api/users/', { data: { current_password: account.password } });
}
