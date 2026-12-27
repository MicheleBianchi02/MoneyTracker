import { afterNavigate, goto } from '$app/navigation';
import { resolve } from '$app/paths';

/**
 * For screens that are left with a button. Goes back to the previous screen or, when
 * this one was opened directly, to the given screen.
 * Call it while the component is being created.
 */
export function createLeave(fallback: '' | 'transactions' | 'settings') {
	let openedFromApp = false;
	afterNavigate(({ from, shallow }) => {
		// Shallow: a sheet of this same screen was opened.
		if (from && !shallow) openedFromApp = true;
	});
	return () => {
		if (openedFromApp) history.back();
		else void goto(resolve(fallback), { replace: true });
	};
}
