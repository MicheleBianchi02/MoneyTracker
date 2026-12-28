import type { Transaction } from '@moneytracker/core';

/** key: a new number for each form, so that the panel starts from scratch. */
type Editing = { key: number; transaction?: Transaction };

let counter = 0;
let current = $state.raw<Editing>();
let dirty = $state(false);
let waiting = $state.raw<() => void>();
let deleting = $state.raw<Transaction>();
let focusRequests = $state(0);

/**
 * The side panel that adds and edits transactions. It belongs to the frame of the app,
 * so it stays open, with what was typed, while the user moves between screens.
 */
export const editor = {
	/** What the panel shows. Closed when undefined. */
	get current() {
		return current;
	},
	/** Grows when the open form should take the focus back. */
	get focusRequests() {
		return focusRequests;
	},

	/** Whether the form holds something that would be lost. */
	get dirty() {
		return dirty;
	},
	set dirty(value: boolean) {
		dirty = value;
	},

	add() {
		if (current && !current.transaction) focusRequests++;
		else editor.before(() => (current = { key: ++counter }));
	},
	edit(transaction: Transaction) {
		if (current?.transaction?.id === transaction.id) focusRequests++;
		else editor.before(() => (current = { key: ++counter, transaction }));
	},
	close() {
		editor.before(() => (current = undefined));
	},

	/** Does something that would lose what was typed. Asks first if there is anything. */
	before(action: () => void) {
		if (dirty) waiting = action;
		else action();
	},
	get asking() {
		return waiting !== undefined;
	},
	discard() {
		const action = waiting;
		waiting = undefined;
		dirty = false;
		action?.();
	},
	keep() {
		waiting = undefined;
	},

	/** The transaction the user is asked to confirm the deletion of. */
	get deleting() {
		return deleting;
	},
	askDelete(transaction: Transaction) {
		deleting = transaction;
	},
	/** done: it was deleted. */
	endDelete(done: boolean) {
		if (done && current?.transaction?.id === deleting?.id) {
			dirty = false;
			current = undefined;
		}
		deleting = undefined;
	}
};
