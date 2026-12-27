import { goto } from '$app/navigation';
import { page } from '$app/state';

/** Opens a sheet as a step in the history, so that the Back button closes it. */
export const openSheet = (sheet: NonNullable<App.PageState['sheet']>) =>
	// eslint-disable-next-line svelte/no-navigation-without-resolve -- the current address
	goto(page.url.href, { state: { ...page.state, sheet }, shallow: true });

/** Does nothing if Back already closed it: going back again would leave the screen. */
export async function closeSheet() {
	if (!page.state.sheet) return;
	const closed = new Promise((resolve) => addEventListener('popstate', resolve, { once: true }));
	history.back();
	await closed;
}

/** Closes the sheet and changes the address of the screen behind it, without adding a step. */
export async function closeSheetAndGo(url: string) {
	await closeSheet();
	// eslint-disable-next-line svelte/no-navigation-without-resolve -- the caller resolves it
	await goto(url, { replace: true, reset: false });
}
