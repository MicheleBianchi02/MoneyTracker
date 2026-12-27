import { redirect } from '@sveltejs/kit';
import { getToken } from '#lib/session.ts';

export const load = () => {
	if (getToken()) redirect(307, '/');
};
