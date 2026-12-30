// Error code -> sentence for the user. The server's own message and the raw code
// are never shown.
import { ApiError } from './api/client.ts';

/** What the user was doing, where the same error means different things. */
export type ErrorAction = 'login' | 'confirmPassword' | 'saveTransaction' | 'deleteCategory';

const UNREACHABLE = "Can't reach the server.";
const GENERIC = 'Something went wrong. Please try again.';

const MESSAGES: Record<string, string> = {
	NETWORK: UNREACHABLE,
	TIMEOUT: "The server didn't answer in time.",
	NOT_MONEYTRACKER: 'There is no MoneyTracker server at this address.',
	VALIDATION: 'Some of the information is not valid. Check it and try again.',
	BAD_REQUEST: 'Some of the information is not valid. Check it and try again.',
	UNAUTHORIZED: 'Your session has expired. Please log in again.',
	FORBIDDEN: "This can't be done.",
	CATEGORY_IN_USE: 'This category has transactions. Move or delete them first.',
	INVALID_CURRENCY: 'This currency is not supported.',
	USER_NOT_FOUND: 'This account no longer exists.',
	CATEGORY_NOT_FOUND: 'This category no longer exists.',
	TRANSACTION_NOT_FOUND: 'This transaction no longer exists.',
	EXCHANGE_RATE_NOT_FOUND: 'No exchange rate is available for this date.',
	SETTING_NOT_FOUND: "This setting isn't available.",
	DUPLICATE_USER: 'This username is already taken.',
	DUPLICATE_CATEGORY: 'A category with this name already exists.',
	DUPLICATE_CURRENCY: 'This currency is already in your list.',
	INTERNAL_SERVER_ERROR: 'Something went wrong on the server. Please try again.'
};

const BY_ACTION: Record<ErrorAction, Record<string, string>> = {
	login: { UNAUTHORIZED: 'Wrong username or password.' },
	confirmPassword: { UNAUTHORIZED: 'The current password is wrong.' },
	saveTransaction: {
		TIMEOUT: "The server didn't answer in time. Check the list before saving again."
	},
	deleteCategory: { FORBIDDEN: 'Delete its subcategories first.' }
};

export function errorMessage(error: unknown, action?: ErrorAction): string {
	if (!(error instanceof ApiError)) return GENERIC;
	// The proxy answers with a bare 5xx when the backend is stopped.
	if (error.code === 'UNKNOWN' && error.status >= 500) return UNREACHABLE;
	return (action && BY_ACTION[action][error.code]) ?? MESSAGES[error.code] ?? GENERIC;
}
