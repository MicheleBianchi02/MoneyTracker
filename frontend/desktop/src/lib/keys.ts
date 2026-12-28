/**
 * True where a key must keep its usual meaning: in a field, in a dialog, or together
 * with Ctrl, Alt or Meta.
 */
export function isTaken(event: KeyboardEvent): boolean {
	if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey) return true;
	if (document.querySelector('dialog[open]')) return true;
	const target = event.target as Element | null;
	return !!target?.closest('input, select, textarea, [contenteditable]');
}
