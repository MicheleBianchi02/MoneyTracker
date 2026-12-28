/**
 * What the user chose on a screen that keeps it in its address. The address changes only
 * once the new data is there, so until then this holds the choice: the controls answer at
 * once, and a second quick choice builds on the first one instead of undoing it.
 */
export class Choice<Value extends object> {
	#next = $state.raw<Value>();
	#current: () => Value;
	#navigate: (value: Value, replace: boolean) => Promise<void>;

	/** current: what the address says. */
	constructor(current: () => Value, navigate: (value: Value, replace: boolean) => Promise<void>) {
		this.#current = current;
		this.#navigate = navigate;
	}

	get value(): Value {
		return this.#next ?? this.#current();
	}

	/** replace: Back leaves the screen, instead of undoing each choice. */
	async change(change: Partial<Value>, { replace = true } = {}) {
		const next = { ...this.value, ...change };
		this.#next = next;
		await this.#navigate(next, replace);
		if (this.#next === next) this.#next = undefined;
	}
}
