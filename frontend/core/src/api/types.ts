// Short names for the generated API types, with a few made more precise.
import type { components } from './schema.d.ts';

type Schemas = components['schemas'];

export type TransactionType = Schemas['TransactionIn']['tr_type'];
export type Transaction = Schemas['TransactionOut'];
export type NewTransaction = Schemas['TransactionIn'];
export type Balance = Schemas['BalanceResponse'];
export type SummaryResponse = Schemas['SummaryResponse'];
/** primary -> secondary (or "N/A") -> "YYYY-MM" -> amount */
export type Summary = SummaryResponse['summary'];
export type CategoryRow = Schemas['CategoryOut'];
export type NewCategory = Schemas['CategoryIn'];
export type Currency = Schemas['Currency'];
export type User = Schemas['UserPublic'];
export type ApiSetting = Schemas['Setting'];

export type ValueFormat =
	| 'comma_dot'
	| 'dot_comma'
	| 'space_comma'
	| 'space_dot'
	| 'apo_dot'
	| 'apo_comma'
	| 'indian'
	| 'scientific'
	| 'no_separator';

export type SettingValues = {
	default_currency: string;
	value_format: ValueFormat;
	theme: 'system' | 'light' | 'dark';
	language: 'en' | 'it' | 'fr';
	multi_currency_active: boolean;
	font_size: number;
};

export type SettingName = keyof SettingValues;

export type Settings = {
	[Name in SettingName]: {
		value: SettingValues[Name];
		/** The allowed values with their captions. Empty when any value is accepted. */
		options: { value: SettingValues[Name]; caption: string }[];
	};
};

/** What a transaction is worth in another currency. Only to show, never to edit. */
export type ConvertedValue = { id: number; date: string; type: TransactionType; value: number };
