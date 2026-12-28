<!-- The transactions of one month as a table. The whole row opens the transaction. -->
<script lang="ts">
	import type { SortKey, SortOrder, Transaction } from '@moneytracker/core';
	import ArrowDown from '@lucide/svelte/icons/arrow-down';
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import { editor } from '#lib/editor.svelte.ts';
	import { t } from '#lib/i18n/index.ts';
	import type { Money } from '#lib/transaction-years.ts';
	import TransactionAmount from './TransactionAmount.svelte';

	type Props = {
		/** Already sorted. */
		transactions: Transaction[];
		/** The amount in another currency, if one is chosen. */
		shownAs: (transaction: Transaction) => Money | undefined;
		/** The id of the month's heading. */
		labelledby: string;
		order: SortOrder;
		onsort: (key: SortKey) => void;
	};

	let { transactions, shownAs, labelledby, order, onsort }: Props = $props();

	const columns: { key: SortKey; label: string; class?: string }[] = [
		{ key: 'date', label: t.transactions.day, class: 'w-18' },
		{ key: 'name', label: t.form.name },
		{ key: 'primary', label: t.form.category, class: 'w-[17%]' },
		{ key: 'secondary', label: t.form.subcategory, class: 'w-[17%]' },
		{ key: 'description', label: t.form.notes, class: '@max-[56.25rem]/frame:hidden' },
		{ key: 'amount', label: t.form.amount, class: 'w-36' }
	];
</script>

<div class="overflow-hidden surface">
	<table aria-labelledby={labelledby} class="w-full table-fixed text-left">
		<thead class="text-caption text-muted">
			<tr class="border-b border-base-300 bg-base-200/50">
				{#each columns as { key, label, class: className } (key)}
					<th
						scope="col"
						class={['p-0 font-medium', className]}
						aria-sort={order.key === key
							? order.descending
								? 'descending'
								: 'ascending'
							: undefined}
					>
						<button
							type="button"
							title={t.transactions.sortBy(label)}
							class={[
								'flex h-9 w-full items-center gap-1 px-3 font-medium hover:text-base-content focus-visible:-outline-offset-2',
								key === 'amount' && 'justify-end',
								order.key === key && 'text-base-content'
							]}
							onclick={() => onsort(key)}
						>
							<span class="truncate">{label}</span>
							{#if order.key === key}
								{#if order.descending}
									<ArrowDown size="0.8125rem" class="shrink-0" aria-hidden="true" />
								{:else}
									<ArrowUp size="0.8125rem" class="shrink-0" aria-hidden="true" />
								{/if}
							{/if}
						</button>
					</th>
				{/each}
			</tr>
		</thead>
		<tbody class="divide-y divide-base-300">
			{#each transactions as transaction (transaction.id)}
				<tr
					class={[
						'relative h-9 transition-colors *:px-3 *:py-1.5 hover:bg-primary/5',
						editor.current?.transaction?.id === transaction.id && 'bg-primary/12'
					]}
				>
					<td class="text-muted tabular-nums">{Number(transaction.tr_date.slice(8))}</td>
					<td class="font-medium">
						<button
							type="button"
							data-transaction={transaction.id}
							class="block w-full truncate text-left outline-none after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-primary"
							onclick={() => editor.edit(transaction)}
						>
							{transaction.name || transaction.primary}
						</button>
					</td>
					<td class="truncate">{transaction.primary}</td>
					<td class="truncate text-muted">{transaction.secondary}</td>
					<td
						class="truncate text-muted @max-[56.25rem]/frame:hidden"
						title={transaction.description}
					>
						{transaction.description}
					</td>
					<td><TransactionAmount {transaction} shown={shownAs(transaction)} /></td>
				</tr>
			{/each}
		</tbody>
	</table>
</div>
