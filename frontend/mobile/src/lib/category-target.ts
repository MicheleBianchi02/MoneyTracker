import type { SecondaryCategory, TransactionType } from '@moneytracker/core';

/** What CategoryForm adds or edits. */
export type CategoryTarget = {
	type: TransactionType;
	/** The primary's name, for a subcategory. */
	parent?: string;
	/** The one to edit. Left out, a new one is added. */
	category?: SecondaryCategory;
	/** A category with subcategories can't be deleted. */
	hasChildren?: boolean;
	/** The names already taken, without its own. */
	siblings: string[];
};
