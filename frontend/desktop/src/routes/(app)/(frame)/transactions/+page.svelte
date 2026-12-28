<script lang="ts">
	import {
		categoryChoices,
		listFilterQuery,
		periodRange,
		type CategoryRow,
		type ListFilter
	} from '@moneytracker/core';
	import ReceiptText from '@lucide/svelte/icons/receipt-text';
	import Search from '@lucide/svelte/icons/search';
	import SearchX from '@lucide/svelte/icons/search-x';
	import X from '@lucide/svelte/icons/x';
	import { onDestroy, untrack } from 'svelte';
	import { goto, invalidate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { Choice } from '#lib/choice.svelte.ts';
	import Button from '#lib/components/Button.svelte';
	import ErrorState from '#lib/components/ErrorState.svelte';
	import PeriodPicker from '#lib/components/PeriodPicker.svelte';
	import Skeleton from '#lib/components/Skeleton.svelte';
	import StateMessage from '#lib/components/StateMessage.svelte';
	import TransactionList from '#lib/components/TransactionList.svelte';
	import { editor } from '#lib/editor.svelte.ts';
	import { errorText } from '#lib/errors.ts';
	import { t } from '#lib/i18n/index.ts';
	import { isTaken } from '#lib/keys.ts';
	import { Latest } from '#lib/latest.svelte.ts';
	import type { PageProps } from './$types';

	const SEARCH_DELAY = 250;

	let { data }: PageProps = $props();

	const list = new Latest(() => data.list);
	let search = $state(untrack(() => data.filter.search));
	let searchInput = $state<HTMLInputElement>();
	let timer: ReturnType<typeof setTimeout> | undefined;
	onDestroy(() => clearTimeout(timer));

	/** The filter is part of the address, so Back and a reload keep it. */
	const choice = new Choice<ListFilter>(
		() => data.filter,
		(next, replace) =>
			goto(resolve(`/(app)/(frame)/transactions?${listFilterQuery(next)}`), {
				replace,
				reset: false
			})
	);
	let filter = $derived(choice.value);

	function change(part: Partial<ListFilter>) {
		clearTimeout(timer);
		search = part.search ?? search;
		void choice.change({ ...part, search });
	}

	function searchSoon() {
		clearTimeout(timer);
		timer = setTimeout(() => change({}), SEARCH_DELAY);
	}

	let categoryRows = $state.raw<CategoryRow[]>([]);
	$effect(() => {
		data.allCategories.then(
			(rows) => (categoryRows = rows),
			() => {} // the list itself shows that the backend doesn't answer
		);
	});
	let choices = $derived(
		filter.type ? categoryChoices(categoryRows, filter.type, periodRange(filter.period)) : []
	);
	// The chosen names stay in the lists even when the period doesn't have them.
	const including = (names: string[], chosen: string | undefined) =>
		chosen && !names.includes(chosen) ? [chosen, ...names] : names;
	let primaries = $derived(
		including(
			choices.map(({ name }) => name),
			filter.primary
		)
	);
	let secondaries = $derived(
		including(
			choices.find(({ name }) => name === filter.primary)?.secondaries ?? [],
			filter.secondary
		)
	);

	// The currency hides nothing.
	let filtered = $derived(filter.period.kind !== 'all' || !!filter.type || search.trim() !== '');
	let filtersHeight = $state(0);

	function onkeydown(event: KeyboardEvent) {
		if (event.key !== '/' || isTaken(event)) return;
		event.preventDefault();
		searchInput?.focus();
		searchInput?.select();
	}

	const SELECT = 'select h-9 w-auto max-w-52 pr-8 text-sm';
	const ACTIVE = 'border-primary bg-primary/10 font-medium text-primary';
</script>

<svelte:head><title>{t.transactions.title} · {t.appName}</title></svelte:head>
<svelte:window {onkeydown} />

<h1 class="pt-5 pb-1">{t.transactions.title}</h1>

<div
	bind:offsetHeight={filtersHeight}
	class="sticky top-0 z-10 -mx-2 flex flex-wrap items-center gap-2 bg-base-200/90 px-2 py-3 backdrop-blur-md"
>
	<PeriodPicker
		period={filter.period}
		onchange={(period: ListFilter['period']) => change({ period })}
	/>
	<select
		aria-label={t.form.type}
		class={[SELECT, filter.type && ACTIVE]}
		value={filter.type ?? ''}
		onchange={({ currentTarget }) =>
			change({
				type: (currentTarget.value || undefined) as ListFilter['type'],
				primary: undefined,
				secondary: undefined
			})}
	>
		<option value="">{t.filters.allTypes}</option>
		<option value="expense">{t.setup.types.expense}</option>
		<option value="income">{t.setup.types.income}</option>
	</select>
	<select
		aria-label={t.form.category}
		class={[SELECT, filter.primary && ACTIVE]}
		disabled={!filter.type}
		title={filter.type ? undefined : t.filters.typeFirst}
		value={filter.primary ?? ''}
		onchange={({ currentTarget }) =>
			change({ primary: currentTarget.value || undefined, secondary: undefined })}
	>
		<option value="">{t.filters.allCategories}</option>
		{#each primaries as name (name)}<option>{name}</option>{/each}
	</select>
	{#if secondaries.length > 0}
		<select
			aria-label={t.form.subcategory}
			class={[SELECT, filter.secondary && ACTIVE]}
			value={filter.secondary ?? ''}
			onchange={({ currentTarget }) => change({ secondary: currentTarget.value || undefined })}
		>
			<option value="">{t.filters.allSubcategories}</option>
			{#each secondaries as name (name)}<option>{name}</option>{/each}
		</select>
	{/if}
	{#if data.codes.length > 1}
		<select
			aria-label={t.filters.currency}
			class={[SELECT, filter.currency && ACTIVE]}
			value={filter.currency ?? ''}
			onchange={({ currentTarget }) => change({ currency: currentTarget.value || undefined })}
		>
			<option value="">{t.filters.originalCurrency}</option>
			{#each data.codes as code (code)}
				<option value={code}>{t.filters.inCurrency(code)}</option>
			{/each}
		</select>
	{/if}
	{#if filtered}
		<Button
			variant="ghost"
			onclick={() =>
				change({
					period: { kind: 'all' },
					type: undefined,
					primary: undefined,
					secondary: undefined,
					search: ''
				})}
		>
			<X size="0.875rem" aria-hidden="true" />
			{t.filters.clear}
		</Button>
	{/if}
	<label class="input ml-auto h-9 max-w-60 min-w-40 flex-1 text-sm">
		<Search size="1rem" class="shrink-0 text-muted" aria-hidden="true" />
		<input
			bind:this={searchInput}
			type="search"
			aria-label={t.filters.search}
			placeholder={t.filters.search}
			autocomplete="off"
			bind:value={search}
			oninput={searchSoon}
			onkeydown={(event) => {
				if (event.key !== 'Escape') return;
				event.preventDefault();
				if (search) change({ search: '' });
				else searchInput?.blur();
			}}
		/>
		<kbd class="rounded border border-base-300 px-1.5 text-tiny text-muted" aria-hidden="true">
			/
		</kbd>
	</label>
</div>

<div
	class={[
		'mt-2 flex flex-col gap-4 transition-opacity',
		list.pending && list.value && 'opacity-60'
	]}
	style:--filters-height="{filtersHeight}px"
	aria-busy={list.pending}
>
	{#if list.error}
		<div class="surface">
			<ErrorState message={errorText(list.error)} onretry={() => invalidate('app:transactions')} />
		</div>
	{:else if !list.value}
		<div role="status" aria-label={t.common.loading} class="flex flex-col gap-3 pt-10">
			{#each [3, 1, 2, 4] as rows, index (index)}
				<div class="grid grid-cols-[4.75rem_minmax(0,1fr)] gap-3">
					<Skeleton class="h-10 rounded-field opacity-50" />
					<Skeleton class={['rounded-box', { 1: 'h-12', 2: 'h-24', 3: 'h-36', 4: 'h-48' }[rows]]} />
				</div>
			{/each}
		</div>
	{:else if list.value.first.rows.length > 0 || list.value.first.olderYear !== null}
		<TransactionList {...list.value} onyear={data.remember} />
	{:else if filtered}
		<div class="surface">
			<StateMessage icon={SearchX} title={t.filters.noneTitle} text={t.filters.none} />
		</div>
	{:else}
		<div class="surface">
			<StateMessage
				icon={ReceiptText}
				title={t.transactions.emptyTitle}
				text={t.transactions.empty}
			>
				{#snippet action()}
					<Button onclick={() => editor.add()}>{t.transactions.add}</Button>
				{/snippet}
			</StateMessage>
		</div>
	{/if}
</div>
