<!-- Asks before deleting the transaction chosen in the list or in the side panel. -->
<script lang="ts">
	import { formatAmount } from '@moneytracker/core';
	import { invalidate } from '$app/navigation';
	import { page } from '$app/state';
	import { api } from '#lib/api.ts';
	import { editor } from '#lib/editor.svelte.ts';
	import { errorText } from '#lib/errors.ts';
	import { t } from '#lib/i18n/index.ts';
	import { toast } from '#lib/toast.svelte.ts';
	import ConfirmDialog from './ConfirmDialog.svelte';

	let working = $state(false);
	let failure = $state('');

	let text = $derived.by(() => {
		if (!editor.deleting) return '';
		const { name, primary, value, currency } = editor.deleting;
		const format = page.data.settings?.value_format.value ?? 'comma_dot';
		return t.transactions.deleteText(
			name || primary,
			`${formatAmount(value, format)}\u00a0${currency}`
		);
	});

	async function remove() {
		if (!editor.deleting || working) return;
		working = true;
		failure = '';
		try {
			await api.deleteTransaction(editor.deleting.id);
			editor.endDelete(true);
			toast.show(t.common.deleted);
			await invalidate('app:transactions');
		} catch (error) {
			failure = errorText(error);
		} finally {
			working = false;
		}
	}
</script>

<ConfirmDialog
	open={!!editor.deleting}
	title={t.transactions.deleteTitle}
	{text}
	confirmLabel={t.common.delete}
	{failure}
	loading={working}
	onconfirm={remove}
	oncancel={() => {
		failure = '';
		editor.endDelete(false);
	}}
/>
