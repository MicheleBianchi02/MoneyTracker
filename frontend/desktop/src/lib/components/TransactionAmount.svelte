<!-- A transaction's amount. Shown in another currency, the original is below it. -->
<script lang="ts">
	import type { Transaction } from '@moneytracker/core';
	import type { Money } from '#lib/transaction-years.ts';
	import Amount from './Amount.svelte';

	type Props = { transaction: Transaction; shown?: Money; tone?: 'signed' | 'unsigned' };

	let { transaction, shown = transaction, tone = 'signed' }: Props = $props();

	let sign = $derived(transaction.tr_type === 'income' ? 1 : -1);
</script>

<span class="block text-right whitespace-nowrap">
	<span class="block font-semibold">
		<Amount value={sign * shown.value} currency={shown.currency} {tone} />
	</span>
	{#if shown.currency !== transaction.currency}
		<span class="block text-caption text-muted">
			<Amount value={transaction.value} currency={transaction.currency} tone="unsigned" />
		</span>
	{/if}
</span>
