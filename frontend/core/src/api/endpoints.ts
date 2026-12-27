// One function per endpoint. The backend's quirks are handled here, once.
import type { DateRange } from '../dates.ts';
import type { Client } from './client.ts';
import type {
	ApiSetting,
	Balance,
	CategoryRow,
	Currency,
	ConvertedValue,
	NewCategory,
	NewTransaction,
	SettingName,
	Settings,
	SettingValues,
	SummaryResponse,
	Transaction,
	TransactionType,
	User
} from './types.ts';

/** The backend may have to download exchange rates before it answers. */
const SLOW = 90_000;

export type TransactionFilter = Partial<DateRange> & {
	type?: TransactionType;
	/** Needs type: the backend silently ignores it otherwise. */
	primary?: string;
	/** Needs primary, for the same reason. */
	secondary?: string;
	/** Matches the start of the name, ignoring case. */
	name?: string;
	order?: 'name' | 'date' | 'value' | 'currency' | 'primary' | 'secondary';
	orderDir?: 'ASC' | 'DESC';
	limit?: number;
	offset?: number;
};

function filterQuery(filter: TransactionFilter) {
	if (filter.primary && !filter.type) throw new Error('A primary filter needs a type');
	if (filter.secondary && !filter.primary) throw new Error('A secondary filter needs a primary');
	return {
		begin_date: filter.begin,
		end_date: filter.end,
		tr_type: filter.type,
		primary: filter.primary,
		secondary: filter.secondary,
		name: filter.name,
		order: filter.order,
		order_dir: filter.orderDir,
		limit: filter.limit,
		offset: filter.offset
	};
}

type TokenResponse = { access_token: string };

export type Api = ReturnType<typeof createApi>;

export function createApi(request: Client) {
	return {
		// Login and account

		/** Returns the token to store. */
		async login(username: string, password: string): Promise<string> {
			const form = { username, password };
			return (await request<TokenResponse>('POST', '/token', { form })).access_token;
		},

		/** Creates the account and returns its token, so no login is needed after it. */
		async signUp(username: string, password: string): Promise<string> {
			const json = { username, password };
			return (await request<TokenResponse>('POST', '/users/', { json })).access_token;
		},

		getCurrentUser: () => request<User>('GET', '/users/me/'),

		/** Needs no password, so a 401 here does mean that the session expired. */
		changeUsername: (newUsername: string) =>
			request<void>('PUT', '/users/', { json: { new_username: newUsername } }),

		changePassword: (currentPassword: string, newPassword: string) =>
			request<void>('PUT', '/users/', {
				json: { old_password: currentPassword, new_password: newPassword },
				keepSessionOn401: true
			}),

		deleteAccount: (currentPassword: string) =>
			request<void>('DELETE', '/users/', {
				json: { current_password: currentPassword },
				keepSessionOn401: true
			}),

		// Transactions

		/**
		 * Always returns original amounts and currencies. to_currency is left out on
		 * purpose: it replaces both, and saving such a row would corrupt it.
		 */
		async listTransactions(filter: TransactionFilter = {}): Promise<Transaction[]> {
			const response = await request<{ transactions: Transaction[] }>('GET', '/transactions/', {
				query: filterQuery(filter)
			});
			return response.transactions;
		},

		addTransaction: (transaction: NewTransaction) =>
			request<void>('POST', '/transactions/', { json: transaction, timeoutMs: SLOW }),

		updateTransaction: (id: number, transaction: NewTransaction) =>
			request<void>('PUT', `/transactions/${id}`, { json: transaction, timeoutMs: SLOW }),

		deleteTransaction: (id: number) => request<void>('DELETE', `/transactions/${id}`),

		// Reports

		getBalance: (toCurrency: string, { begin, end }: DateRange) =>
			request<Balance>('GET', '/transactions/balance/', {
				query: { to_currency: toCurrency, begin_date: begin, end_date: end },
				timeoutMs: SLOW
			}),

		getSummary: (
			toCurrency: string,
			type: TransactionType,
			{ begin, end }: Partial<DateRange> = {}
		) =>
			request<SummaryResponse>('GET', '/transactions/summary/', {
				query: { to_currency: toCurrency, tr_type: type, begin_date: begin, end_date: end },
				timeoutMs: SLOW
			}),

		/**
		 * Each transaction's value in one currency. Leaves out everything else, so a
		 * converted amount can never end up in the edit form.
		 */
		async listConvertedValues(
			toCurrency: string,
			filter: TransactionFilter
		): Promise<{ values: ConvertedValue[]; isValid: boolean }> {
			const { transactions, is_valid } = await request<{
				transactions: Transaction[];
				is_valid: boolean;
			}>('GET', '/transactions/', {
				query: { ...filterQuery(filter), to_currency: toCurrency },
				timeoutMs: SLOW
			});
			return {
				values: transactions.map(({ id, tr_date, tr_type, value }) => ({
					id,
					date: tr_date,
					type: tr_type,
					value
				})),
				isValid: is_valid
			};
		},

		// Categories

		/** Without a year, the categories of every year. */
		listCategories: (year?: number, type?: TransactionType) =>
			request<CategoryRow[]>('GET', '/categories/', { query: { year, cat_type: type } }),

		/** All or nothing. Adding a secondary also creates its primary. */
		addCategories: (categories: NewCategory[]) =>
			request<void>('POST', '/categories/', { json: categories }),

		/** The id of the secondary, or of the primary when there is no secondary. */
		renameCategory: (id: number, newName: string) =>
			request<void>('PUT', `/categories/${id}`, { query: { new_name: newName } }),

		deleteCategory: (id: number) => request<void>('DELETE', `/categories/${id}`),

		// Settings and currencies

		async getSettings(): Promise<Settings> {
			const settings = await request<ApiSetting[]>('GET', '/settings/');
			return Object.fromEntries(
				settings.map(({ name, value, allowed_settings }) => [
					name,
					{
						value,
						options: allowed_settings.map((option) => ({
							value: option.item_value,
							caption: option.caption
						}))
					}
				])
			) as unknown as Settings;
		},

		setSetting: <Name extends SettingName>(name: Name, value: SettingValues[Name]) =>
			request<void>('POST', '/settings/', { json: { setting_name: name, value } }),

		/** The user's own currencies. Empty for a new user. */
		listCurrencies: () => request<Currency[]>('GET', '/settings/currencies/'),

		/** Every currency that can be added, without the discontinued ones. */
		listAvailableCurrencies: () =>
			request<Currency[]>('GET', '/settings/currencies/available/', {
				query: { is_active: true }
			}),

		/** The body is a bare JSON string: "USD". */
		addCurrency: (code: string) => request<void>('POST', '/settings/currencies/', { json: code }),

		deleteCurrency: (code: string) =>
			request<void>('DELETE', '/settings/currencies/', { query: { currency_code: code } })
	};
}
