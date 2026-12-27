import { groupCategories } from '@moneytracker/core';
import { api } from '#lib/api.ts';
import type { PageLoad } from './$types';

export const load: PageLoad = ({ depends, url }) => {
	depends('app:categories');
	const text = url.searchParams.get('year') ?? '';
	const year = /^\d{4}$/.test(text) ? Number(text) : new Date().getFullYear();
	const groups = api.listCategories(year).then(groupCategories);
	groups.catch(() => {}); // the page shows the error itself
	return { year, groups };
};
