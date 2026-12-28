/** The currency of the last transaction added on this device. */
const KEY = 'mt-last-currency';

export const getLastCurrency = () => localStorage.getItem(KEY);
export const setLastCurrency = (code: string) => localStorage.setItem(KEY, code);
export const forgetLastCurrency = () => localStorage.removeItem(KEY);
