import { createApi, createClient } from '@moneytracker/core';
import { endSession, getToken } from './session.ts';

export const api = createApi(
	createClient({
		baseUrl: '/api',
		getToken,
		onUnauthorized: () => endSession('expired')
	})
);
