import { createApi, createClient } from '@moneytracker/core';
import { exchangeRates } from './exchange-rates.svelte.ts';
import { endSession, getToken } from './session.ts';

const backend = createApi(
	createClient({
		baseUrl: '/api',
		getToken,
		onUnauthorized: () => endSession('expired')
	})
);

export const api: typeof backend = {
	...backend,
	// These convert amounts, so they need the exchange rates.
	getBalance: (...args) => exchangeRates.wait(() => backend.getBalance(...args)),
	getSummary: (...args) => exchangeRates.wait(() => backend.getSummary(...args)),
	listConvertedValues: (...args) => exchangeRates.wait(() => backend.listConvertedValues(...args))
};
