/** How the report tables look. Kept while moving between screens, not after a reload. */
export const tableChoices = $state({
	/** Names of the categories whose subcategories are shown. */
	opened: [] as string[],
	hideEmpty: false
});
