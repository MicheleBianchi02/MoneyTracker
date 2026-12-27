import { describe, expect, it } from 'vitest';
import { ApiError, errorMessage } from '../../src/index.ts';

const error = (code: string, status = 400) => new ApiError(status, code, 'server text');
const GENERIC = errorMessage(new Error('anything'));

// Every code the backend can send (section 4.3 of the plan) plus the client's own.
const CODES = [
	'BAD_REQUEST',
	'CATEGORY_IN_USE',
	'INVALID_CURRENCY',
	'UNAUTHORIZED',
	'FORBIDDEN',
	'USER_NOT_FOUND',
	'CATEGORY_NOT_FOUND',
	'TRANSACTION_NOT_FOUND',
	'EXCHANGE_RATE_NOT_FOUND',
	'SETTING_NOT_FOUND',
	'DUPLICATE_USER',
	'DUPLICATE_CATEGORY',
	'DUPLICATE_CURRENCY',
	'INTERNAL_SERVER_ERROR',
	'NETWORK',
	'TIMEOUT',
	'VALIDATION'
];

describe('errorMessage', () => {
	it.each(CODES)('has its own sentence for %s', (code) => {
		expect(errorMessage(error(code))).not.toBe(GENERIC);
	});

	it('never shows the server text or the raw code', () => {
		expect(errorMessage(error('SOMETHING_NEW'))).toBe(GENERIC);
		expect(GENERIC).not.toContain('anything');
	});

	it('depends on what the user was doing', () => {
		expect(errorMessage(error('UNAUTHORIZED'), 'login')).toBe('Wrong username or password.');
		expect(errorMessage(error('UNAUTHORIZED'), 'confirmPassword')).toContain('password is wrong');
		expect(errorMessage(error('FORBIDDEN'), 'deleteCategory')).toContain('subcategories first');
		expect(errorMessage(error('TIMEOUT', 0), 'saveTransaction')).toContain('Check the list');
		expect(errorMessage(error('NETWORK', 0), 'saveTransaction')).toBe("Can't reach the server.");
	});

	it('treats a bare 5xx from the proxy as an unreachable server', () => {
		expect(errorMessage(error('UNKNOWN', 502))).toBe("Can't reach the server.");
		expect(errorMessage(error('UNKNOWN', 404))).toBe(GENERIC);
	});
});
