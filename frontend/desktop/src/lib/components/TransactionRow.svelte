<!-- One transaction of a day's card. Opens it in the side panel. -->
<script lang="ts">
	import type { Transaction } from '@moneytracker/core';
	import { editor } from '#lib/editor.svelte.ts';
	import type { Money } from '#lib/transaction-years.ts';
	import CategoryBadge from './CategoryBadge.svelte';
	import TransactionAmount from './TransactionAmount.svelte';

	type Props = {
		transaction: Transaction;
		/** The amount in another currency. */
		shown?: Money;
		/** Below the name, after the category. Left out, the notes are shown there. */
		detail?: string;
	};

	let { transaction, shown, detail }: Props = $props();

	let category = $derived(
		[transaction.primary, detail ?? transaction.secondary].filter(Boolean).join(' · ')
	);
</script>

<button
	type="button"
	data-transaction={transaction.id}
	aria-current={editor.current?.transaction?.id === transaction.id ? 'true' : undefined}
	class="grid min-h-12 w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 px-4 py-1.5 text-left transition-colors first:rounded-t-box last:rounded-b-box hover:bg-primary/5 focus-visible:-outline-offset-2 aria-[current=true]:bg-primary/12"
	onclick={() => editor.edit(transaction)}
>
	<CategoryBadge name={transaction.primary} />
	<span class="flex min-w-0 items-center gap-6">
		<span class="min-w-0 flex-1">
			<span class="block truncate font-medium">{transaction.name || transaction.primary}</span>
			<span class="block truncate text-caption text-muted">{category}</span>
		</span>
		{#if transaction.description && detail === undefined}
			<span class="min-w-0 flex-1 truncate text-caption text-muted @max-[56.25rem]/frame:hidden">
				{transaction.description}
			</span>
		{/if}
	</span>
	<TransactionAmount {transaction} {shown} />
</button>
