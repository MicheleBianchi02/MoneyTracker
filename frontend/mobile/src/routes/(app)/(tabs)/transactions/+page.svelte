<script lang="ts">
	import { errorMessage, listFilterQuery, type ListFilter, type Period } from '@moneytracker/core';
	import ReceiptText from '@lucide/svelte/icons/receipt-text';
	import Search from '@lucide/svelte/icons/search';
	import SearchX from '@lucide/svelte/icons/search-x';
	import SlidersHorizontal from '@lucide/svelte/icons/sliders-horizontal';
	import X from '@lucide/svelte/icons/x';
	import { onDestroy, untrack } from 'svelte';
	import { goto, invalidate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import BottomSheet from '#lib/components/BottomSheet.svelte';
	import Button from '#lib/components/Button.svelte';
	import ErrorState from '#lib/components/ErrorState.svelte';
	import FilterSheet from '#lib/components/FilterSheet.svelte';
	import Skeleton from '#lib/components/Skeleton.svelte';
	import StateMessage from '#lib/components/StateMessage.svelte';
	import TransactionList from '#lib/components/TransactionList.svelte';
	import { formatDate, formatMonth, t } from '#lib/i18n/index.ts';
	import { closeSheet, closeSheetAndGo, openSheet } from '#lib/sheet.ts';
	import type { PageProps } from './$types';

	const SEARCH_DELAY = 300;

	let { data }: PageProps = $props();

	let filter = $derived(data.listFilter);
	let search = $state(untrack(() => data.listFilter.search));
	let timer: ReturnType<typeof setTimeout> | undefined;
	onDestroy(() => clearTimeout(timer));

	const address = (next: ListFilter) =>
		resolve(`/(app)/(tabs)/transactions?${listFilterQuery(next)}`);

	/** The filter is part of the address, so coming back from a transaction keeps it. */
	function show(next: ListFilter) {
		clearTimeout(timer);
		search = next.search;

		void goto(address(next), { replace: true, reset: false });
	}

	function searchSoon() {
		clearTimeout(timer);
		timer = setTimeout(() => show({ ...filter, search }), SEARCH_DELAY);
	}

	function periodName(period: Period) {
		switch (period.kind) {
			case 'all':
				return '';
			case 'month':
				return formatMonth(period.year, period.month);
			case 'year':
				return String(period.year);
			case 'custom':
				return `${formatDate(period.begin)} – ${formatDate(period.end)}`;
		}
	}

	/** One for each filter in use, with what is left when it is removed. */
	let chips = $derived.by(() => {
		const { period, type, primary, secondary, currency } = filter;
		const current = { ...filter, search };
		const list: { name: string; without: ListFilter }[] = [];
		if (period.kind !== 'all') {
			list.push({ name: periodName(period), without: { ...current, period: { kind: 'all' } } });
		}
		if (type) {
			const without = { ...current, type: undefined, primary: undefined, secondary: undefined };
			list.push({ name: t.form.types[type], without });
		}
		if (primary) {
			const without = { ...current, primary: undefined, secondary: undefined };
			list.push({ name: primary, without });
		}
		if (secondary) list.push({ name: secondary, without: { ...current, secondary: undefined } });
		if (currency) {
			const without = { ...current, currency: undefined };
			list.push({ name: t.filters.inCurrency(currency), without });
		}
		return list;
	});
	// The currency hides nothing.
	let filtered = $derived(
		filter.period.kind !== 'all' || !!filter.type || filter.search.trim() !== ''
	);
	const clear = () => show({ period: { kind: 'all' }, search: '', currency: filter.currency });
</script>

<svelte:head><title>{t.transactions.title} · {t.appName}</title></svelte:head>

<h1 class="py-2">{t.transactions.title}</h1>

<div class="flex gap-2">
	<label class="input h-12 min-w-0 flex-1 text-base">
		<Search size={18} class="shrink-0 text-muted" aria-hidden="true" />
		<input
			type="search"
			aria-label={t.filters.search}
			placeholder={t.filters.search}
			autocomplete="off"
			enterkeyhint="search"
			bind:value={search}
			oninput={searchSoon}
		/>
	</label>
	<button
		type="button"
		aria-label={t.filters.title}
		aria-haspopup="dialog"
		class={[
			'grid size-[48px] shrink-0 place-items-center rounded-field border',
			chips.length > 0 ? 'border-primary bg-primary/10 text-primary' : 'border-base-300 bg-base-100'
		]}
		onclick={() => openSheet('filter')}
	>
		<SlidersHorizontal size={20} aria-hidden="true" />
	</button>
</div>

{#if chips.length > 0}
	<div class="flex flex-wrap gap-2">
		{#each chips as { name, without }, index (index)}
			<button
				type="button"
				aria-label={t.filters.remove(name)}
				class="flex min-h-12 max-w-full items-center gap-1.5 rounded-field bg-primary/10 px-3 text-caption font-medium text-primary"
				onclick={() => show(without)}
			>
				<span class="min-w-0 truncate">{name}</span>
				<X size={16} class="shrink-0" aria-hidden="true" />
			</button>
		{/each}
	</div>
{/if}

{#await data.first}
	<div role="status" aria-label={t.common.loading} class="flex flex-col gap-3">
		<Skeleton class="h-16 rounded-box" />
		<Skeleton class="h-48 rounded-box" />
		<Skeleton class="h-32 rounded-box" />
	</div>
{:then first}
	{#if first.rows.length > 0}
		{#key first}
			<TransactionList
				{first}
				pageSize={data.pageSize}
				filter={data.filter}
				currency={filter.currency}
			/>
		{/key}
	{:else if filtered}
		<div class="surface">
			<StateMessage icon={SearchX} title={t.filters.noneTitle} text={t.filters.none}>
				{#snippet action()}
					<Button variant="secondary" onclick={clear}>{t.filters.clear}</Button>
				{/snippet}
			</StateMessage>
		</div>
	{:else}
		<div class="surface">
			<StateMessage
				icon={ReceiptText}
				title={t.transactions.emptyTitle}
				text={t.transactions.empty}
			>
				{#snippet action()}
					<Button onclick={() => goto(resolve('transactions/new'))}>{t.transactions.add}</Button>
				{/snippet}
			</StateMessage>
		</div>
	{/if}
{:catch error}
	<div class="surface">
		<ErrorState message={errorMessage(error)} onretry={() => invalidate('app:transactions')} />
	</div>
{/await}

<BottomSheet open={page.state.sheet === 'filter'} title={t.filters.title} onclose={closeSheet}>
	{#if page.state.sheet === 'filter'}
		<FilterSheet
			filter={{ ...filter, search }}
			currencies={data.codes}
			onapply={(next: ListFilter) => {
				clearTimeout(timer);
				void closeSheetAndGo(address(next));
			}}
		/>
	{/if}
</BottomSheet>
