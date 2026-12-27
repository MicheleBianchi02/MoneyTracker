import type { Currency, Settings, Transaction, User } from '@moneytracker/core';

// See https://svelte.dev/docs/kit/types#app.d.ts
declare global {
	namespace App {
		// interface Error {}
		// interface Locals {}
		/** Loaded once in (app)/+layout.ts, so it is missing on the login pages. */
		interface PageData {
			user?: User;
			settings?: Settings;
			currencies?: Currency[];
		}
		interface PageState {
			/** The row to edit: the backend can't fetch a single transaction. */
			transaction?: Transaction;
			/** The open bottom sheet. Kept here so that the Back button closes it. */
			sheet?:
				'delete' | 'month' | 'filter' | 'category' | 'username' | 'password' | 'deleteAccount';
		}
		// interface Platform {}
	}
}

export {};
