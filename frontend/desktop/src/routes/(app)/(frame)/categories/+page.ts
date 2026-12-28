import { groupCategories } from '@moneytracker/core';
import { api } from '#lib/api.ts';
import { soon } from '#lib/soon.ts';
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ depends, url }) => {
	depends('app:categories');
	const text = url.searchParams.get('year') ?? '';
	const year = /^[1-9]\d{3}$/.test(text) ? Number(text) : new Date().getFullYear();
	const list = api.listCategories(year).then((rows) => ({ year, groups: groupCategories(rows) }));
	await soon(list);
	return { year, list };
};
