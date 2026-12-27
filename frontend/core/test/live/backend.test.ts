// Runs core against the DEVELOPMENT backend (frontend/scripts/dev-backend.sh).
// Creates its own user and deletes it at the end.
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import {
	ApiError,
	categoryTotals,
	copyCategoriesToYear,
	createApi,
	createClient,
	groupCategories,
	monthlyTotals,
	yearRange,
	type NewTransaction
} from '../../src/index.ts';

let token: string | null = null;
const onUnauthorized = vi.fn();
const api = createApi(
	createClient({ baseUrl: 'http://127.0.0.1:8000', getToken: () => token, onUnauthorized })
);

const username = `live-test-${Date.now()}`;
const PASSWORD = 'live-test-pass';
const YEAR = new Date().getFullYear() - 1; // its exchange rates are already stored
const expense = (change: Partial<NewTransaction> = {}): NewTransaction => ({
	tr_date: `${YEAR}-03-10`,
	tr_type: 'expense',
	primary: 'Food',
	secondary: null,
	name: 'Lunch',
	value: 10,
	currency: 'EUR',
	description: '',
	...change
});
const code = async (promise: Promise<unknown>) => {
	const error: unknown = await promise.catch((cause: unknown) => cause);
	return error instanceof ApiError ? `${error.status} ${error.code}` : 'no ApiError';
};

beforeAll(async () => {
	token = await api.signUp(username, PASSWORD);
});
afterAll(async () => {
	if (token) await api.deleteAccount(PASSWORD);
});

describe('against the real backend', { timeout: 60_000 }, () => {
	it('accepts the sign-up token, and login gives another one', async () => {
		expect((await api.getCurrentUser()).username).toBe(username);
		expect(await api.login(username, PASSWORD)).toBeTruthy();
		expect(await code(api.signUp(username, PASSWORD))).toBe('409 DUPLICATE_USER');
	});

	it('keeps the session after a wrong password', async () => {
		expect(await code(api.changePassword('wrong', 'x'))).toBe('401 UNAUTHORIZED');
		expect(await code(api.deleteAccount('wrong'))).toBe('401 UNAUTHORIZED');
		expect(onUnauthorized).not.toHaveBeenCalled();
	});

	it('manages currencies and settings', async () => {
		expect(await api.listCurrencies()).toEqual([]);
		await api.addCurrency('EUR');
		await api.addCurrency('USD');
		expect((await api.listCurrencies()).map((currency) => currency.code)).toEqual(['EUR', 'USD']);
		expect(await code(api.addCurrency('USD'))).toBe('409 DUPLICATE_CURRENCY');
		const available = await api.listAvailableCurrencies();
		expect(available.length).toBeGreaterThan(20);
		expect(available.every((currency) => currency.is_active)).toBe(true);

		await api.setSetting('value_format', 'dot_comma');
		await api.setSetting('multi_currency_active', false);
		const settings = await api.getSettings();
		expect(settings.value_format.value).toBe('dot_comma');
		expect(settings.value_format.options).toHaveLength(9);
		expect(settings.multi_currency_active.value).toBe(false);
		expect(settings.default_currency.value).toBe('EUR');
	});

	it('creates, copies, renames and protects categories', async () => {
		await api.addCategories([
			{ year: YEAR, category_type: 'expense', primary: 'Food', secondary: 'Bar' },
			{ year: YEAR, category_type: 'income', primary: 'Salary', secondary: null }
		]);
		await api.addCategories(copyCategoriesToYear(await api.listCategories(YEAR), YEAR + 1));
		const { expense: copied, income } = groupCategories(await api.listCategories(YEAR + 1));
		expect(copied.map(({ name, secondaries }) => [name, secondaries.length])).toEqual([
			['Food', 1]
		]);
		expect(income.map(({ name }) => name)).toEqual(['Salary']);

		const food = copied[0]!;
		expect(await code(api.deleteCategory(food.id))).toBe('403 FORBIDDEN');
		await api.renameCategory(food.secondaries[0]!.id, 'Café & more');
		const renamed = groupCategories(await api.listCategories(YEAR + 1, 'expense'));
		expect(renamed.expense[0]?.secondaries[0]?.name).toBe('Café & more');
		await api.deleteCategory(food.secondaries[0]!.id);
		await api.deleteCategory(food.id);
		expect(await api.listCategories(YEAR + 1, 'expense')).toEqual([]);
	});

	it('edits a foreign-currency transaction without changing its amount', async () => {
		await api.addTransaction(expense({ value: 20, currency: 'USD', secondary: 'Bar' }));
		const [saved] = await api.listTransactions({ type: 'expense', primary: 'Food' });
		expect(saved).toMatchObject({ value: 20, currency: 'USD', secondary: 'Bar' });

		const { id, ...fields } = saved!;
		await api.updateTransaction(id, { ...fields, name: 'Dinner' });
		const [edited] = await api.listTransactions({ name: 'dinn' });
		expect(edited).toMatchObject({ id, name: 'Dinner', value: 20, currency: 'USD' });

		const used = groupCategories(await api.listCategories(YEAR, 'expense')).expense[0]!;
		expect(await code(api.deleteCategory(used.secondaries[0]!.id))).toBe('400 CATEGORY_IN_USE');
		await api.deleteTransaction(id);
		expect(await api.listTransactions()).toEqual([]);
		expect(await code(api.deleteTransaction(id))).toBe('404 TRANSACTION_NOT_FOUND');
	});

	it('gives reports that agree with the balance', async () => {
		await api.addTransaction(expense({ value: 10.5 }));
		await api.addTransaction(expense({ value: 30, secondary: 'Bar', tr_date: `${YEAR}-12-31` }));
		await api.addTransaction(expense({ value: 7, currency: 'USD', tr_date: `${YEAR}-05-05` }));
		const balance = await api.getBalance('EUR', yearRange(YEAR));
		const { summary } = await api.getSummary('EUR', 'expense', yearRange(YEAR));
		const months = monthlyTotals(summary, YEAR);
		expect(months[2]).toBe(10.5);
		expect(months[11]).toBe(30);
		expect(months.reduce((a, b) => a + b)).toBeCloseTo(balance.tot_expense, 6);
		const [food] = categoryTotals(summary);
		expect(food?.total).toBeCloseTo(balance.tot_expense, 6);
		expect(food?.secondaries.map(({ name }) => name)).toEqual(['Bar', null]);
	});

	it('reports an expired session', async () => {
		const valid = token;
		token = 'not-a-token';
		expect(await code(api.getCurrentUser())).toBe('401 UNAUTHORIZED');
		expect(onUnauthorized).toHaveBeenCalledTimes(1);
		token = valid;
	});
});
