import type { Currency, Settings, User } from '@moneytracker/core';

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
		// interface PageState {}
		// interface Platform {}
	}
}

export {};
