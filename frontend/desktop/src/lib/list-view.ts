/**
 * How the transaction list looks. Kept on the device, not in the account: the phone may
 * want something else.
 */
export type ListView = 'cards' | 'tables';
const KEY = 'mt-desktop-list-view';

export const getListView = (): ListView =>
	localStorage.getItem(KEY) === 'tables' ? 'tables' : 'cards';
export const setListView = (view: ListView) => localStorage.setItem(KEY, view);
