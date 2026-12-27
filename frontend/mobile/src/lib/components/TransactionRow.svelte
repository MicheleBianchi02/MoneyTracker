<script lang="ts">
	import type { Transaction } from '@moneytracker/core';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { formatDay } from '#lib/i18n/index.ts';
	import Amount from './Amount.svelte';
	import CategoryBadge from './CategoryBadge.svelte';

	type Props = {
		transaction: Transaction;
		/** Shows the date in place of the subcategory, where rows aren't grouped by day. */
		showDate?: boolean;
	};

	let { transaction, showDate = false }: Props = $props();

	let href = $derived(resolve('/(app)/transactions/[id]', { id: String(transaction.id) }));
	let details = $derived(
		[transaction.primary, showDate ? formatDay(transaction.tr_date) : transaction.secondary]
			.filter(Boolean)
			.join(' · ')
	);

	function open(event: MouseEvent) {
		event.preventDefault();
		void goto(href, { state: { transaction } });
	}
</script>

<!-- With a very large text size, the amount moves to its own line. -->
<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- href is resolved above -->
<a {href} onclick={open} class="flex min-h-16 flex-wrap items-center gap-x-3 rounded-box px-4 py-2">
	<CategoryBadge name={transaction.primary} />
	<span class="min-w-0 flex-1 basis-20">
		<span class="block truncate font-medium">{transaction.name || transaction.primary}</span>
		<span class="block truncate text-caption text-muted">{details}</span>
	</span>
	<span class="ml-auto font-semibold">
		<Amount
			value={transaction.tr_type === 'income' ? transaction.value : -transaction.value}
			currency={transaction.currency}
		/>
	</span>
</a>
