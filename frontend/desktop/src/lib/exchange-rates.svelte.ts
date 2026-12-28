import { ApiError } from '@moneytracker/core';

/** Long enough for the first download, also with a slow connection. */
const PATIENCE = 60_000;
const PAUSE = 2_000;

let waiting = $state(0);

/**
 * At the very first start, the backend downloads the exchange rates in the background.
 * Until they are there, everything that needs them answers with a bare server error.
 */
export const exchangeRates = {
	/** True while an answer waits for the rates. */
	get arriving() {
		return waiting > 0;
	},

	/** Repeats the request until the rates are there. Any other error is thrown at once. */
	async wait<Value>(request: () => Promise<Value>): Promise<Value> {
		const end = Date.now() + PATIENCE;
		let isWaiting = false;
		try {
			for (;;) {
				try {
					return await request();
				} catch (error) {
					const mayBeRates = error instanceof ApiError && error.status === 500;
					if (!mayBeRates || Date.now() > end) throw error;
				}
				if (!isWaiting) {
					isWaiting = true;
					waiting++;
				}
				await new Promise((resolve) => setTimeout(resolve, PAUSE));
			}
		} finally {
			if (isWaiting) waiting--;
		}
	}
};
