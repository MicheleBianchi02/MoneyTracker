/**
 * The last answer of a request that is repeated when something changes. The old answer
 * stays until the new one arrives, so the screen doesn't flash at every change.
 * Create it while the component is being created.
 */
export class Latest<Value> {
	value = $state.raw<Value>();
	error = $state.raw<unknown>();
	/** True while value is missing or belongs to the request before. */
	pending = $state(true);

	constructor(request: () => Promise<Value>) {
		$effect(() => {
			let isLatest = true;
			this.pending = true;
			request().then(
				(value) => {
					if (!isLatest) return;
					this.value = value;
					this.error = undefined;
					this.pending = false;
				},
				(error: unknown) => {
					if (!isLatest) return;
					this.error = error;
					this.pending = false;
				}
			);
			return () => (isLatest = false);
		});
	}
}
