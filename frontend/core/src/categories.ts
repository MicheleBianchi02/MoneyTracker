import type { CategoryRow, NewCategory, TransactionType } from './api/types.ts';

/** Primaries first, so it also works with backends that depend on the order. */
export function copyCategoriesToYear(rows: CategoryRow[], year: number): NewCategory[] {
	const copy = ({ category_type, primary, secondary }: CategoryRow): NewCategory => ({
		year,
		category_type,
		primary,
		secondary
	});
	return [
		...rows.filter((row) => row.secondary === null).map(copy),
		...rows.filter((row) => row.secondary !== null).map(copy)
	];
}

/** id is the one to use when renaming or deleting. */
export type SecondaryCategory = { id: number; name: string };
export type PrimaryCategory = SecondaryCategory & { secondaries: SecondaryCategory[] };
export type CategoryGroups = Record<TransactionType, PrimaryCategory[]>;

const byName = (a: SecondaryCategory, b: SecondaryCategory) => a.name.localeCompare(b.name);

/** Groups the rows of ONE year: primaries with their secondaries, split by type. */
export function groupCategories(rows: CategoryRow[]): CategoryGroups {
	const groups: CategoryGroups = { income: [], expense: [] };
	const primaries = new Map<number, PrimaryCategory>();

	for (const row of rows) {
		let primary = primaries.get(row.id_primary);
		if (!primary) {
			primary = { id: row.id_primary, name: row.primary, secondaries: [] };
			primaries.set(row.id_primary, primary);
			groups[row.category_type].push(primary);
		}
		if (row.id_secondary !== null && row.secondary !== null) {
			primary.secondaries.push({ id: row.id_secondary, name: row.secondary });
		}
	}

	for (const primary of primaries.values()) primary.secondaries.sort(byName);
	groups.income.sort(byName);
	groups.expense.sort(byName);
	return groups;
}

/** Picks one of count colours. The same name always gives the same one. */
export function colorIndex(name: string, count: number): number {
	let hash = 0;
	for (const char of name) hash = (hash * 31 + char.codePointAt(0)!) >>> 0;
	return hash % count;
}
