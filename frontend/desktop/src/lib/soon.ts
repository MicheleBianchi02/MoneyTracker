const PATIENCE = 250;

/**
 * Waits a moment for something that is usually fast. The screen then appears complete, and
 * going back finds the old scroll position. A slow answer shows its placeholders instead.
 */
export const soon = (promise: Promise<unknown>): Promise<unknown> =>
	Promise.race([
		promise.catch(() => {}), // who shows it handles the error
		new Promise((resolve) => setTimeout(resolve, PATIENCE))
	]);
