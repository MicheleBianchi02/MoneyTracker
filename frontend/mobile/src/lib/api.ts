import { createApi, createClient } from '@moneytracker/core';
import { getServer } from './server-address.ts';
import { endSession, getToken } from './session.ts';

export const api = createApi(
	createClient({
		baseUrl: `${getServer() ?? ''}/api`, // a new server reloads the app
		getToken,
		onUnauthorized: () => endSession('expired')
	})
);
