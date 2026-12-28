<!--
	Transactions by month, as one card per day or one table per month. Without a period,
	the year before follows when the end comes near.
-->
<script lang="ts">
	import {
		groupByDay,
		groupByMonth,
		sortTransactions,
		totalsOf,
		type Amounts,
		type ListFilter,
		type SortKey,
		type SortOrder,
		type Transaction
	} from '@moneytracker/core';
	import { editor } from '#lib/editor.svelte.ts';
	import { errorText } from '#lib/errors.ts';
	import { formatMonth, t, weekday } from '#lib/i18n/index.ts';
	import { isTaken } from '#lib/keys.ts';
	import { getListView } from '#lib/list-view.ts';
	import { loadYear, type LoadedRows, type Money } from '#lib/transaction-years.ts';
	import Alert from './Alert.svelte';
	import Amount from './Amount.svelte';
	import Button from './Button.svelte';
	import RateWarning from './RateWarning.svelte';
	import TransactionRow from './TransactionRow.svelte';
	import TransactionTable from './TransactionTable.svelte';

	type Props = {
		first: LoadedRows;
		filter: ListFilter;
		/** Of the totals, and of all amounts if the filter has a currency. */
		currency: string;
		/** Called with the oldest year on screen, so that a refresh asks for all of it. */
		onyear: (year: number) => void;
	};

	let { first, filter, currency, onyear }: Props = $props();

	const id = $props.id();
	const ROW_HEIGHT = 52; // about
	const view = getListView();

	let rows = $derived(first.rows);
	let olderYear = $derived(first.olderYear);
	let loading = $state(false);
	let failure = $state('');
	let months = $derived(groupByMonth(rows));

	// The old amounts stay until those of a refreshed list arrive.
	let amounts = $state.raw<Amounts>(new Map());
	let ratesValid = $state(true);
	let conversionFailure = $state('');

	$effect(() => {
		let isLatest = true;
		conversionFailure = '';
		first.converted.then(
			(converted) => {
				if (!isLatest) return;
				amounts = converted.amounts;
				ratesValid = converted.ratesValid;
			},
			(error: unknown) => {
				if (isLatest) conversionFailure = errorText(error);
			}
		);
		return () => (isLatest = false);
	});

	async function showOlder() {
		const list = first;
		if (loading || olderYear === null) return;
		const year = olderYear;
		loading = true;
		failure = '';
		try {
			const older = await loadYear(filter, currency, year);
			const converted = await older.converted;
			if (list !== first) return; // refreshed or filtered meanwhile
			amounts = new Map([...amounts, ...converted.amounts]);
			ratesValid &&= converted.ratesValid;
			rows = [...rows, ...older.rows];
			olderYear = older.olderYear;
			onyear(year);
		} catch (error) {
			if (list === first) failure = errorText(error);
		} finally {
			loading = false;
		}
	}

	function whenNear(node: Element) {
		const observer = new IntersectionObserver(
			(entries) => {
				if (entries.some(({ isIntersecting }) => isIntersecting)) void showOlder();
			},
			{ rootMargin: '500px' }
		);
		observer.observe(node);
		return () => observer.disconnect();
	}

	/** Only with a chosen currency: otherwise every row shows its own. */
	function shownAs({ id }: Transaction): Money | undefined {
		const value = filter.currency ? amounts.get(id) : undefined;
		return value === undefined ? undefined : { value, currency };
	}

	let order = $state.raw<SortOrder>({ key: 'date', descending: true });
	/** Again on the same column: the other way round. Dates and amounts start from the top. */
	function sort(key: SortKey) {
		const descending = key === 'date' || key === 'amount';
		order = { key, descending: order.key === key ? !order.descending : descending };
	}

	let list = $state<HTMLElement>();

	/** Arrows move between transactions, Delete asks to delete the one in focus. */
	function onkeydown(event: KeyboardEvent) {
		if (isTaken(event) || !list) return;
		const items = [...list.querySelectorAll<HTMLElement>('[data-transaction]')];
		const current = items.indexOf(document.activeElement as HTMLElement);
		if (event.key === 'ArrowDown') items[current + 1]?.focus();
		else if (event.key === 'ArrowUp') items[Math.max(current - 1, 0)]?.focus();
		else if (event.key === 'Delete' && current >= 0) {
			const chosen = rows.find((row) => String(row.id) === items[current]?.dataset.transaction);
			if (chosen) editor.askDelete(chosen);
		} else return;
		event.preventDefault();
	}
</script>

<svelte:window {onkeydown} />

{#if !ratesValid}<RateWarning />{/if}
{#if conversionFailure}<Alert message={conversionFailure} />{/if}

<div bind:this={list} class="flex flex-col gap-4">
	{#each months as { year, month, transactions } (`${year}-${month}`)}
		{const totals = $derived(totalsOf(transactions, amounts))}
		<!-- Months out of sight cost nothing. The side space keeps their shadows visible. -->
		<section
			class="-mx-4 flex flex-col gap-3 px-4 pb-4 [content-visibility:auto]"
			style:contain-intrinsic-size="auto {transactions.length * ROW_HEIGHT}px"
		>
			<!-- Stays in view while its month scrolls by, below the filters. -->
			<header
				class="sticky top-(--filters-height) z-5 -mx-2 flex flex-wrap items-baseline justify-between gap-x-6 rounded-b-field bg-base-200/90 px-2 py-2 backdrop-blur-md"
			>
				<h2 id="{id}-{year}-{month}" class="text-base font-semibold">
					{formatMonth(year, month)}
				</h2>
				{#if totals}
					<p class="flex animate-fade gap-5" title={t.transactions.monthTotals(currency)}>
						{#if totals.income > 0}<Amount value={totals.income} {currency} />{/if}
						{#if totals.expense > 0}<Amount value={-totals.expense} {currency} />{/if}
					</p>
				{/if}
			</header>
			{#if view === 'tables'}
				<TransactionTable
					transactions={sortTransactions(transactions, order, amounts)}
					{shownAs}
					labelledby="{id}-{year}-{month}"
					{order}
					onsort={sort}
				/>
			{:else}
				{#each groupByDay(transactions) as { date, transactions: ofDay } (date)}
					<section class="grid grid-cols-[4.75rem_minmax(0,1fr)] items-start gap-3">
						<h3 class="flex min-h-12 flex-col justify-center text-right leading-tight">
							<span class="text-lg font-semibold tabular-nums">{Number(date.slice(8))}</span>
							<span class="text-caption text-muted">{weekday(date)}</span>
						</h3>
						<ul class="divide-y divide-base-300 surface">
							{#each ofDay as transaction (transaction.id)}
								<li><TransactionRow {transaction} shown={shownAs(transaction)} /></li>
							{/each}
						</ul>
					</section>
				{/each}
			{/if}
		</section>
	{/each}
</div>

{#if olderYear !== null}
	<div class="flex flex-col items-center gap-3 py-4">
		{#if failure}<Alert message={failure} />{/if}
		<!-- Created again for each year: if it is still on screen, the next year loads too. -->
		{#key olderYear}
			<div {@attach whenNear}>
				<Button variant="secondary" {loading} onclick={showOlder}>
					{loading ? t.transactions.loadingYear(olderYear) : t.transactions.showYear(olderYear)}
				</Button>
			</div>
		{/key}
	</div>
{:else if months.length > 0}
	<p class="py-4 text-center text-caption text-muted">{t.transactions.end}</p>
{/if}
