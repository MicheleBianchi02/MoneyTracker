// Calendar dates in local time. toISOString() converts to UTC, so just after
// midnight in Italy it would return yesterday. Never use it for a date.

export type DateRange = { begin: string; end: string };

export function toIsoDate(date: Date): string {
	const month = String(date.getMonth() + 1).padStart(2, '0');
	const day = String(date.getDate()).padStart(2, '0');
	return `${date.getFullYear()}-${month}-${day}`;
}

/** Local midnight. new Date("2026-12-27") would be UTC midnight instead. */
export function fromIsoDate(iso: string): Date {
	const [year = 0, month = 1, day = 1] = iso.split('-').map(Number);
	return new Date(year, month - 1, day);
}

/** month is 1 to 12. */
export function monthRange(year: number, month: number): DateRange {
	return {
		begin: toIsoDate(new Date(year, month - 1, 1)),
		end: toIsoDate(new Date(year, month, 0))
	};
}

export function yearRange(year: number): DateRange {
	return { begin: `${year}-01-01`, end: `${year}-12-31` };
}

/** The month key used by the summary endpoint, e.g. "2026-03". month is 1 to 12. */
export function monthKey(year: number, month: number): string {
	return `${year}-${String(month).padStart(2, '0')}`;
}
