<!-- The choices take effect together, with the button at the end. -->
<script lang="ts">
	import {
		categoryChoices,
		errorMessage,
		isIsoDate,
		monthRange,
		periodRange,
		type CategoryRow,
		type ListFilter,
		type Month,
		type Period,
		type TransactionType
	} from '@moneytracker/core';
	import { onMount, untrack } from 'svelte';
	import { api } from '#lib/api.ts';
	import { t } from '#lib/i18n/index.ts';
	import Alert from './Alert.svelte';
	import Button from './Button.svelte';
	import MonthGrid from './MonthGrid.svelte';
	import Segmented from './Segmented.svelte';
	import TextField from './TextField.svelte';
	import YearField from './YearField.svelte';

	type Props = {
		filter: ListFilter;
		/** The codes to choose from. None hides the choice. */
		currencies: string[];
		onapply: (filter: ListFilter) => void;
	};

	let { filter, currencies, onapply }: Props = $props();

	const kinds: Period['kind'][] = ['all', 'month', 'year', 'custom'];
	const types = ['all', 'expense', 'income'] as const;

	// A copy to edit. The sheet creates this component each time it opens.
	const start = untrack(() => filter);
	const now = new Date();
	const thisMonth: Month = { year: now.getFullYear(), month: now.getMonth() + 1 };
	const { period } = start;

	let kind = $state(period.kind);
	let month = $state.raw<Month>(period.kind === 'month' ? period : thisMonth);
	let year = $state(period.kind === 'year' ? period.year : thisMonth.year);
	const range = period.kind === 'custom' ? period : monthRange(thisMonth.year, thisMonth.month);
	let begin = $state(range.begin);
	let end = $state(range.end);
	let type = $state<TransactionType | 'all'>(start.type ?? 'all');
	let primary = $state(start.primary ?? '');
	let secondary = $state(start.secondary ?? '');
	let currency = $state(start.currency ?? '');

	let rows = $state.raw<CategoryRow[]>([]);
	let failure = $state('');
	let datesInvalid = $state(false);

	let chosenPeriod = $derived.by((): Period => {
		switch (kind) {
			case 'all':
				return { kind };
			case 'month':
				return { kind, year: month.year, month: month.month };
			case 'year':
				return { kind, year };
			case 'custom':
				return { kind, begin, end };
		}
	});
	let choices = $derived(
		type === 'all' ? [] : categoryChoices(rows, type, periodRange(chosenPeriod))
	);
	// The chosen names stay in the lists even when the period doesn't have them.
	const including = (names: string[], chosen: string) =>
		chosen && !names.includes(chosen) ? [chosen, ...names] : names;
	let primaries = $derived(
		including(
			choices.map(({ name }) => name),
			primary
		)
	);
	let secondaries = $derived(
		including(choices.find(({ name }) => name === primary)?.secondaries ?? [], secondary)
	);

	onMount(async () => {
		try {
			rows = await api.listCategories();
		} catch (error) {
			failure = errorMessage(error);
		}
	});

	function apply(event: SubmitEvent) {
		event.preventDefault();
		datesInvalid = kind === 'custom' && !(isIsoDate(begin) && isIsoDate(end) && begin <= end);
		if (datesInvalid) return;
		onapply({
			period: chosenPeriod,
			type: type === 'all' ? undefined : type,
			primary: primary || undefined,
			secondary: secondary || undefined,
			search: filter.search,
			currency: currency || undefined
		});
	}
</script>

<form class="mt-4 flex flex-col gap-5" onsubmit={apply} novalidate>
	<div class="flex flex-col gap-3">
		<p class="text-caption font-medium" aria-hidden="true">{t.period.label}</p>
		<Segmented
			name="period"
			label={t.period.label}
			options={kinds.map((value) => ({ value, label: t.period.kinds[value] }))}
			value={kind}
			onchange={(choice: Period['kind']) => (kind = choice)}
		/>
		{#if kind === 'month'}
			<div><MonthGrid value={month} onpick={(choice: Month) => (month = choice)} /></div>
		{:else if kind === 'year'}
			<YearField bind:year />
		{:else if kind === 'custom'}
			<div class="flex flex-wrap gap-3 *:flex-1">
				<TextField type="date" label={t.period.from} bind:value={begin} />
				<TextField type="date" label={t.period.to} bind:value={end} />
			</div>
			{#if datesInvalid}<Alert message={t.period.invalid} />{/if}
		{/if}
	</div>

	<div class="flex flex-col gap-3">
		<p class="text-caption font-medium" aria-hidden="true">{t.form.type}</p>
		<Segmented
			name="filter-type"
			label={t.form.type}
			options={types.map((value) => ({
				value,
				label: value === 'all' ? t.filters.allTypes : t.form.types[value]
			}))}
			value={type}
			onchange={(choice: TransactionType | 'all') => {
				type = choice;
				primary = secondary = '';
			}}
		/>
		{#if type === 'all'}
			<p class="text-caption text-muted">{t.filters.typeFirst}</p>
		{:else}
			<select
				aria-label={t.form.category}
				class="select h-12 w-full text-base"
				bind:value={primary}
				onchange={() => (secondary = '')}
			>
				<option value="">{t.filters.allCategories}</option>
				{#each primaries as name (name)}<option>{name}</option>{/each}
			</select>
			{#if secondaries.length > 0}
				<select
					aria-label={t.form.subcategory}
					class="select h-12 w-full text-base"
					bind:value={secondary}
				>
					<option value="">{t.filters.allSubcategories}</option>
					{#each secondaries as name (name)}<option>{name}</option>{/each}
				</select>
			{/if}
		{/if}
		{#if failure}<Alert message={failure} />{/if}
	</div>

	{#if currencies.length > 0}
		<label>
			<span class="mb-1 block text-caption font-medium">{t.filters.currency}</span>
			<select class="select h-12 w-full text-base" bind:value={currency}>
				<option value="">{t.filters.originalCurrency}</option>
				{#each currencies as code (code)}<option>{code}</option>{/each}
			</select>
		</label>
	{/if}

	<Button type="submit">{t.filters.apply}</Button>
</form>
