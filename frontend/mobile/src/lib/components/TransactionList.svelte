<!-- Transactions by day. Loads more while scrolling. -->
<script lang="ts">
	import {
		errorMessage,
		groupByDay,
		mergeTransactions,
		nextPage,
		type Transaction
	} from '@moneytracker/core';
	import { untrack } from 'svelte';
	import { beforeNavigate } from '$app/navigation';
	import { api } from '#lib/api.ts';
	import { formatDay, t } from '#lib/i18n/index.ts';
	import { listMemory } from '#lib/list-memory.ts';
	import ErrorState from './ErrorState.svelte';
	import Skeleton from './Skeleton.svelte';
	import TransactionRow from './TransactionRow.svelte';

	type Props = {
		/** The first page. A new list is created when it changes. */
		first: { rows: Transaction[]; complete: boolean };
		pageSize: number;
	};

	let { first, pageSize }: Props = $props();

	let rows = $state.raw(untrack(() => first.rows));
	let complete = $state(untrack(() => first.complete));
	let failure = $state('');
	let loading = false;
	let days = $derived(groupByDay(rows));

	async function loadMore() {
		if (loading) return;
		loading = true;
		failure = '';
		try {
			const { end, limit } = nextPage(rows, pageSize);
			const page = await api.listTransactions({ end, limit, order: 'date', orderDir: 'DESC' });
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

{#each days as { date, transactions } (date)}
	<section>
		<h2 class="px-1 pb-1.5 text-caption font-medium text-muted">{formatDay(date)}</h2>
		<ul class="divide-y divide-base-300 surface">
			{#each transactions as transaction (transaction.id)}
				<li><TransactionRow {transaction} /></li>
			{/each}
		</ul>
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
