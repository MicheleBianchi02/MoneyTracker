import { ApiError, errorMessage, type ErrorAction } from '@moneytracker/core';
import { appControl } from './app-control.svelte.ts';
import { t } from './i18n/index.ts';

/**
 * The sentence for an error. When the program on this computer was closed, for example
 * from another tab, it says how to go on instead of talking about a server.
 */
export function errorText(error: unknown, action?: ErrorAction): string {
	const noAnswer = error instanceof ApiError && error.code === 'NETWORK';
	return noAnswer && appControl.canQuit ? t.errors.appClosed : errorMessage(error, action);
}
