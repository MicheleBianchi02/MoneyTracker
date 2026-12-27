import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApi, type Client, type NewTransaction } from '../../src/index.ts';

const request = vi.fn();
const api = createApi(request as unknown as Client);
const range = { begin: '2026-12-01', end: '2026-12-31' };
const transaction: NewTransaction = {
	tr_date: '2026-12-27',
	tr_type: 'expense',
	primary: 'Food',
	secondary: null,
	name: 'Lunch',
	value: 12.5,
	currency: 'EUR',
	description: ''
};

beforeEach(() => {
	request.mockReset().mockResolvedValue(undefined);
});

describe('account', () => {
	it('logs in with a form and signs up with JSON, returning the token', async () => {
		request.mockResolvedValue({ access_token: 'abc', token_type: 'bearer' });
		const user = { username: 'ann', password: 'pw' };
		expect(await api.login('ann', 'pw')).toBe('abc');
		expect(await api.signUp('ann', 'pw')).toBe('abc');
		expect(request.mock.calls).toEqual([
			['POST', '/token', { form: user }],
			['POST', '/users/', { json: user }]
		]);
	});

	it('reads the current user', async () => {
		await api.getCurrentUser();
		expect(request).toHaveBeenCalledWith('GET', '/users/me/');
	});

	it('keeps the session on 401 only where a password is checked', async () => {
		await api.changePassword('old', 'new');
		await api.deleteAccount('old');
		await api.changeUsername('bob');
		expect(request.mock.calls).toEqual([
			[
				'PUT',
				'/users/',
				{ json: { old_password: 'old', new_password: 'new' }, keepSessionOn401: true }
			],
			['DELETE', '/users/', { json: { current_password: 'old' }, keepSessionOn401: true }],
			['PUT', '/users/', { json: { new_username: 'bob' } }]
		]);
	});
});

describe('transactions', () => {
	it('lists them with the filter and never asks for a conversion', async () => {
		request.mockResolvedValue({ transactions: [], is_valid: true });
		const filter = { ...range, type: 'expense', primary: 'Food', secondary: 'Bar' } as const;
		expect(await api.listTransactions({ ...filter, limit: 50, offset: 0 })).toEqual([]);
		const [method, path, options] = request.mock.calls[0] as [string, string, { query: object }];
		expect([method, path]).toEqual(['GET', '/transactions/']);
		expect(options.query).toMatchObject({
			begin_date: '2026-12-01',
			end_date: '2026-12-31',
			tr_type: 'expense',
			primary: 'Food',
			secondary: 'Bar',
			limit: 50,
			offset: 0
		});
		expect(options.query).not.toHaveProperty('to_currency');
	});

	it('refuses filters that the backend would silently ignore', async () => {
		await expect(api.listTransactions({ primary: 'Food' })).rejects.toThrow('type');
		await expect(api.listTransactions({ type: 'expense', secondary: 'Bar' })).rejects.toThrow(
			'primary'
		);
		expect(request).not.toHaveBeenCalled();
	});

	it('gives saves a long timeout', async () => {
		await api.addTransaction(transaction);
		await api.updateTransaction(7, transaction);
		await api.deleteTransaction(7);
		expect(request.mock.calls).toEqual([
			['POST', '/transactions/', { json: transaction, timeoutMs: 90_000 }],
			['PUT', '/transactions/7', { json: transaction, timeoutMs: 90_000 }],
			['DELETE', '/transactions/7']
		]);
	});

	it('gives reports a long timeout', async () => {
		await api.getBalance('EUR', range);
		await api.getSummary('EUR', 'income', range);
		const query = { to_currency: 'EUR', begin_date: '2026-12-01', end_date: '2026-12-31' };
		expect(request.mock.calls).toEqual([
			['GET', '/transactions/balance/', { query, timeoutMs: 90_000 }],
			[
				'GET',
				'/transactions/summary/',
				{ query: { ...query, tr_type: 'income' }, timeoutMs: 90_000 }
			]
		]);
	});
});

describe('converted values', () => {
	it('returns nothing that could be saved by mistake', async () => {
		request.mockResolvedValue({ transactions: [{ ...transaction, id: 3 }], is_valid: false });
		expect(
			await api.listConvertedValues('USD', { ...range, type: 'expense', primary: 'Food' })
		).toEqual({
			values: [{ id: 3, date: '2026-12-27', type: transaction.tr_type, value: 12.5 }],
			isValid: false
		});
		expect(request.mock.calls[0]?.[2]).toMatchObject({
			query: { to_currency: 'USD', tr_type: 'expense', primary: 'Food', begin_date: range.begin }
		});
	});
});

describe('categories, settings and currencies', () => {
	it('sends categories as a list and a new name in the query', async () => {
		const category = {
			year: 2026,
			category_type: 'expense',
			primary: 'Food',
			secondary: null
		} as const;
		await api.listCategories(2026, 'expense');
		await api.addCategories([category]);
		await api.renameCategory(3, 'Meals');
		await api.deleteCategory(3);
		expect(request.mock.calls).toEqual([
			['GET', '/categories/', { query: { year: 2026, cat_type: 'expense' } }],
			['POST', '/categories/', { json: [category] }],
			['PUT', '/categories/3', { query: { new_name: 'Meals' } }],
			['DELETE', '/categories/3']
		]);
	});

	it('returns settings by name, with their options', async () => {
		request.mockResolvedValue([
			{
				id_setting: 2,
				name: 'theme',
				constrained: true,
				allowed_settings: [{ item_value: 'dark', caption: 'Dark Mode' }],
				value: 'dark'
			},
			{
				id_setting: 3,
				name: 'multi_currency_active',
				constrained: false,
				allowed_settings: [],
				value: false
			}
		]);
		expect(await api.getSettings()).toEqual({
			theme: { value: 'dark', options: [{ value: 'dark', caption: 'Dark Mode' }] },
			multi_currency_active: { value: false, options: [] }
		});
	});

	it('changes settings and currencies', async () => {
		await api.setSetting('theme', 'light');
		await api.listCurrencies();
		await api.listAvailableCurrencies();
		await api.addCurrency('USD');
		await api.deleteCurrency('USD');
		expect(request.mock.calls).toEqual([
			['POST', '/settings/', { json: { setting_name: 'theme', value: 'light' } }],
			['GET', '/settings/currencies/'],
			['GET', '/settings/currencies/available/', { query: { is_active: true } }],
			['POST', '/settings/currencies/', { json: 'USD' }],
			['DELETE', '/settings/currencies/', { query: { currency_code: 'USD' } }]
		]);
	});
});
