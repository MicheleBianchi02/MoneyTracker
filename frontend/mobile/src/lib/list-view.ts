/**
 * How the transaction list looks. Kept on the device, not in the account: it is about
 * this screen, and another app or a computer may want something else.
 */
export type ListView = 'cards' | 'table';
const KEY = 'mt-list-view';

export const getListView = (): ListView =>
	localStorage.getItem(KEY) === 'table' ? 'table' : 'cards';
export const setListView = (view: ListView) => localStorage.setItem(KEY, view);
