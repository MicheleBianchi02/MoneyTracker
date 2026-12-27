<script lang="ts">
	import type { Transaction } from '@moneytracker/core';
	import type { Money } from '#lib/converted.ts';
	import { formatDay } from '#lib/i18n/index.ts';
	import CategoryBadge from './CategoryBadge.svelte';
	import TransactionAmount from './TransactionAmount.svelte';
	import TransactionLink from './TransactionLink.svelte';

	type Props = {
		transaction: Transaction;
		/** The amount in another currency. */
		shown?: Money;
		/** Shows the date in place of the subcategory, where rows aren't grouped by day. */
		showDate?: boolean;
	};

	let { transaction, shown, showDate = false }: Props = $props();

	let details = $derived(
		[transaction.primary, showDate ? formatDay(transaction.tr_date) : transaction.secondary]
			.filter(Boolean)
			.join(' · ')
	);
</script>

<!-- With a very large text size, the amount moves to its own line. -->
<TransactionLink
	{transaction}
	class="flex min-h-16 flex-wrap items-center gap-x-3 rounded-box px-4 py-2"
>
	<CategoryBadge name={transaction.primary} />
	<span class="min-w-0 flex-1 basis-20">
		<span class="block truncate font-medium">{transaction.name || transaction.primary}</span>
		<span class="block truncate text-caption text-muted">{details}</span>
	</span>
	<span class="ml-auto"><TransactionAmount {transaction} {shown} /></span>
</TransactionLink>
