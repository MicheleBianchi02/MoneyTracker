import { browser } from '$app/env';

const SERVER_KEY = 'mt-server';

type AppWindow = Window & { Capacitor?: { isNativePlatform(): boolean } };

/**
 * The pages of the Android app are inside the app, so it must be told where the server is.
 * In a browser they come from the server itself, and there is nothing to choose.
 */
export const isAndroidApp =
	browser && ((window as AppWindow).Capacitor?.isNativePlatform() ?? false);

/** Without a slash at the end. Null in a browser, and until the user enters one. */
export const getServer = () => (isAndroidApp ? localStorage.getItem(SERVER_KEY) : null);
export const setServer = (address: string) => localStorage.setItem(SERVER_KEY, address);
