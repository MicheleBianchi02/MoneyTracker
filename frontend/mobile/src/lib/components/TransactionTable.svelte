<!-- The transactions of one month as a table. The whole row opens the transaction. -->
<script lang="ts">
	import type { Transaction } from '@moneytracker/core';
	import type { Converted } from '#lib/converted.ts';
	import { t } from '#lib/i18n/index.ts';
	import TransactionAmount from './TransactionAmount.svelte';
	import TransactionLink from './TransactionLink.svelte';

	type Props = {
		transactions: Transaction[];
		/** Amounts in another currency. */
		amounts: Converted['amounts'];
		/** The id of the month's heading. */
		labelledby: string;
	};

	let { transactions, amounts, labelledby }: Props = $props();
</script>

<div class="overflow-x-auto surface">
	<table aria-labelledby={labelledby} class="w-full text-left text-caption">
		<thead class="text-muted">
			<tr class="border-b border-base-300 *:py-2.5 *:font-medium">
				<th scope="col" class="pr-1.5 pl-3">{t.transactions.day}</th>
				<th scope="col" class="px-1.5">{t.form.name}</th>
				<th scope="col" class="px-1.5">{t.form.category}</th>
				<th scope="col" class="pr-3 pl-1.5 text-right">{t.form.amount}</th>
			</tr>
		</thead>
		<tbody class="divide-y divide-base-300">
			{#each transactions as transaction (transaction.id)}
				<tr class="relative h-12 *:py-2">
					<td class="pr-1.5 pl-3 text-muted tabular-nums">
						{Number(transaction.tr_date.slice(8))}
					</td>
					<td class="min-w-17 px-1.5 font-medium wrap-anywhere hyphens-auto">
						<TransactionLink {transaction} class="after:absolute after:inset-0">
							{transaction.name || transaction.primary}
						</TransactionLink>
					</td>
					<td class="min-w-19 px-1.5 wrap-anywhere hyphens-auto">
						{transaction.primary}
						{#if transaction.secondary}
							<span class="block text-muted">{transaction.secondary}</span>
						{/if}
					</td>
					<td class="pr-3 pl-1.5 whitespace-nowrap">
						<TransactionAmount {transaction} shown={amounts.get(transaction.id)} />
					</td>
				</tr>
			{/each}
		</tbody>
	</table>
</div>
