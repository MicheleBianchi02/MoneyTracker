<script lang="ts">
	import { errorMessage } from '@moneytracker/core';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import { onMount, untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { api } from '#lib/api.ts';
	import ConfirmSheet from '#lib/components/ConfirmSheet.svelte';
	import TransactionForm from '#lib/components/TransactionForm.svelte';
	import { t } from '#lib/i18n/index.ts';
	import { createLeave } from '#lib/leave.ts';
	import { toast } from '#lib/toast.svelte.ts';

	// Passed by the list. The backend can't fetch one transaction, so after a reload
	// there is nothing to edit.
	const transaction = untrack(() => page.state.transaction);
	const leave = createLeave('transactions');
	onMount(() => {
		if (!transaction) void goto(resolve('transactions'), { replace: true });
	});

	let deleting = $state(false);
	let failure = $state('');

	const askToDelete = () => {
		failure = '';
		return goto(resolve('/(app)/transactions/[id]', { id: String(transaction?.id) }), {
			state: { ...page.state, sheet: 'delete' },
			shallow: true
		});
	};

	async function confirmDelete() {
		if (!transaction || deleting) return;
		deleting = true;
		failure = '';
		try {
			await api.deleteTransaction(transaction.id);
		} catch (error) {
			failure = errorMessage(error);
			deleting = false;
			return;
		}
		toast.show(t.common.deleted);
		// The open sheet is a step of its own in the history.
		history.go(page.state.sheet ? -2 : -1);
	}
</script>

{#if transaction}
	<TransactionForm {transaction} onclose={leave}>
		{#snippet action()}
			<button
				type="button"
				aria-label={t.common.delete}
				class="grid size-[48px] place-items-center rounded-field text-error"
				onclick={askToDelete}
			>
				<Trash2 size={22} aria-hidden="true" />
			</button>
		{/snippet}
	</TransactionForm>

	<ConfirmSheet
		open={page.state.sheet === 'delete'}
		title={t.form.deleteTitle}
		text={t.form.deleteText}
		confirmLabel={t.common.delete}
		{failure}
		loading={deleting}
		onconfirm={confirmDelete}
		oncancel={() => history.back()}
	/>
{/if}
