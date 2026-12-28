// Talks to the launcher (/app), not to the backend (/api).

/** False with the development backend, and on a home server. */
async function askCanQuit(): Promise<boolean> {
	try {
		const response = await fetch('/app/info');
		const info = (await response.json()) as { app?: string; can_quit?: boolean };
		return info.app === 'MoneyTracker' && info.can_quit === true;
	} catch {
		return false; // no launcher: the answer is the app's own page
	}
}

let canQuit = $state(false);
let closed = $state(false);

export const appControl = {
	/** Whether this page belongs to a program on the user's own computer. */
	get canQuit() {
		return canQuit;
	},
	/** True after Quit: nothing in the page works any more. */
	get closed() {
		return closed;
	},

	async start() {
		canQuit = await askCanQuit();
	},

	/** The header proves that the request comes from this page and not from another website. */
	async quit() {
		const response = await fetch('/app/quit', {
			method: 'POST',
			headers: { 'X-MoneyTracker': '1' }
		});
		if (!response.ok) throw new Error(`HTTP ${response.status}`);
		closed = true;
	}
};
