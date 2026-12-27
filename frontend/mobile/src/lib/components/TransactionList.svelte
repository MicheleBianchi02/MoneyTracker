<!-- Transactions by month, as cards for each day or as a table. Loads more while scrolling. -->
<script lang="ts">
	import {
		errorMessage,
		groupByDay,
		groupByMonth,
		mergeTransactions,
		nextPage,
		type Transaction,
		type TransactionFilter
	} from '@moneytracker/core';
	import { untrack } from 'svelte';
	import { beforeNavigate } from '$app/navigation';
	import { api } from '#lib/api.ts';
	import { convertRows, type Converted } from '#lib/converted.ts';
	import { formatDay, formatMonth, t } from '#lib/i18n/index.ts';
	import { listMemory } from '#lib/list-memory.ts';
	import { getListView } from '#lib/list-view.ts';
	import ErrorState from './ErrorState.svelte';
	import RateWarning from './RateWarning.svelte';
	import Skeleton from './Skeleton.svelte';
	import TransactionRow from './TransactionRow.svelte';
	import TransactionTable from './TransactionTable.svelte';

	type Props = {
		/** The first page. A new list is created when it changes. */
		first: { rows: Transaction[]; complete: boolean; converted: Converted };
		pageSize: number;
		/** What the first page was asked with. */
		filter: TransactionFilter;
		/** Shows every amount in this currency instead of its own. */
		currency?: string;
	};

	let { first, pageSize, filter, currency }: Props = $props();

	let rows = $state.raw(untrack(() => first.rows));
	let converted = $state.raw(untrack(() => first.converted));
	let complete = $state(untrack(() => first.complete));
	let failure = $state('');
	let loading = false;
	let months = $derived(groupByMonth(rows));
	const id = $props.id();
	const view = getListView();

	async function loadMore() {
		if (loading) return;
		loading = true;
		failure = '';
		try {
			const { end, limit } = nextPage(rows, pageSize);
			const page = await api.listTransactions({
				...filter,
				end,
				limit,
				order: 'date',
				orderDir: 'DESC'
			});
			const more = await convertRows(page, filter, currency);
			converted = {
				amounts: new Map([...converted.amounts, ...more.amounts]),
				ratesValid: converted.ratesValid && more.ratesValid
			};
			complete = page.length < limit;
			rows = mergeTransactions(rows, page);
		} catch (error) {
			failure = errorMessage(error);
		} finally {
			loading = false;
		}
	}

	function whenNear(node: Element) {
		const observer = new IntersectionObserver(
			(entries) => {
				if (entries.some(({ isIntersecting }) => isIntersecting)) void loadMore();
			},
			{ rootMargin: '600px' }
		);
		observer.observe(node);
		return () => observer.disconnect();
	}

	beforeNavigate(({ to }) => {
		const opensForm = to?.route?.id?.startsWith('/(app)/transactions/');
		listMemory.count = opensForm ? rows.length : 0;
	});
</script>

{#if !converted.ratesValid}<RateWarning />{/if}

{#each months as { year, month, transactions }, index (`${year}-${month}`)}
	<section class={['flex flex-col gap-3', index > 0 && 'mt-4']}>
		<!-- Stays in view while its month scrolls by. -->
		<h2
			id="{id}-{year}-{month}"
			class="sticky top-0 z-2 -mx-4 border-b border-base-300 bg-base-200 px-5 pt-[calc(env(safe-area-inset-top)+0.5rem)] pb-2 text-lg font-semibold"
		>
			{formatMonth(year, month)}
		</h2>
		{#if view === 'table'}
			<TransactionTable
				{transactions}
				amounts={converted.amounts}
				labelledby="{id}-{year}-{month}"
			/>
		{:else}
			{#each groupByDay(transactions) as { date, transactions: ofDay } (date)}
				<section>
					<h3 class="px-1 pb-1.5 text-caption font-medium text-muted">{formatDay(date)}</h3>
					<ul class="divide-y divide-base-300 surface">
						{#each ofDay as transaction (transaction.id)}
							<li>
								<TransactionRow {transaction} shown={converted.amounts.get(transaction.id)} />
							</li>
						{/each}
					</ul>
				</section>
			{/each}
		{/if}
	</section>
{/each}

{#if failure}
	<div class="surface"><ErrorState message={failure} onretry={loadMore} /></div>
{:else if !complete}
	<!-- Created again after each page: if it is still on screen, the next page loads too. -->
	{#key rows}
		<div role="status" aria-label={t.transactions.loadingMore} {@attach whenNear}>
			<Skeleton class="h-16 rounded-box" />
		</div>
	{/key}
{/if}
