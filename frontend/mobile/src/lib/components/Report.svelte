<!-- A report once its amounts have arrived: one year by month, or all of them by year. -->
<script lang="ts">
	import {
		categoryTotals,
		listFilterQuery,
		monthKey,
		monthlyTotals,
		yearlyTotals,
		yearRange,
		type ListFilter,
		type ReportCategory,
		type Summary
	} from '@moneytracker/core';
	import { resolve } from '$app/paths';
	import { formatMonth, monthName, t } from '#lib/i18n/index.ts';
	import type { ReportChoice } from '#lib/report-address.ts';
	import RateWarning from './RateWarning.svelte';
	import ReportChart from './ReportChart.svelte';
	import ReportTable from './ReportTable.svelte';

	type Props = {
		summary: Summary;
		/** The first and the last year of the summary. */
		years: { first: number; last: number };
		ratesValid: boolean;
		choice: ReportChoice;
		currency: string;
		onchoose: (change: Partial<ReportChoice>) => unknown;
		/** Opens a year as a new step, so that Back returns to all of them. */
		onopenyear: (year: number) => unknown;
		/** Names of the open categories of the table. */
		opened: string[];
	};

	let {
		summary,
		years,
		ratesValid,
		choice,
		currency,
		onchoose,
		onopenyear,
		opened = $bindable()
	}: Props = $props();

	const thisYear = new Date().getFullYear();
	const list = (from: number, to: number) =>
		Array.from({ length: to - from + 1 }, (_, index) => from + index);

	let isAll = $derived(choice.view === 'years');
	let { year, month } = $derived(choice);
	// The address may contain a year without data, for example after changing type.
	let from = $derived(Math.min(Math.max(choice.from ?? years.first, years.first), years.last));
	let to = $derived(Math.max(Math.min(choice.to ?? years.last, years.last), from));

	let period = $derived(
		isAll ? t.reports.years(from, to) : month ? formatMonth(year, month) : String(year)
	);
	let bars = $derived(
		isAll
			? list(from, to).map((shown) => ({
					name: String(shown),
					label: to - from < 7 ? String(shown) : `’${String(shown).slice(-2)}`
				}))
			: list(1, 12).map((number) => ({
					name: monthName(number, 'long'),
					label: monthName(number, 'narrow')
				}))
	);
	const valuesOf = (category: ReportCategory | undefined) =>
		isAll ? yearlyTotals(summary, from, to, category) : monthlyTotals(summary, year, category);

	let categories = $derived(
		categoryTotals(
			summary,
			isAll
				? { from: monthKey(from, 1), to: monthKey(to, 12) }
				: month
					? { from: monthKey(year, month), to: monthKey(year, month) }
					: {}
		)
	);

	let listPeriod = $derived.by((): ListFilter['period'] => {
		if (!isAll) return month ? { kind: 'month', year, month } : { kind: 'year', year };
		if (from === years.first && to === years.last) return { kind: 'all' };
		if (from === to) return { kind: 'year', year: from };
		return { kind: 'custom', begin: yearRange(from).begin, end: yearRange(to).end };
	});
	function listAddress(primary: string, secondary?: string) {
		const { type, currency: chosenCurrency } = choice;
		const query = listFilterQuery({
			period: listPeriod,
			type,
			primary,
			secondary,
			search: '',
			currency: chosenCurrency
		});
		return resolve(`/(app)/(tabs)/transactions?${query}`);
	}

	function select(index: number) {
		if (isAll) return onopenyear(from + index);
		return onchoose({ month: month === index + 1 ? undefined : index + 1 });
	}
</script>

{#snippet yearSelect(
	label: string,
	options: number[],
	value: number,
	onchange: (year: number) => unknown
)}
	<label class="min-w-32 flex-1">
		<span class="mb-1 block text-caption font-medium">{label}</span>
		<select
			class="select h-12 w-full text-base"
			bind:value={() => value, (chosen: number) => void onchange(chosen)}
		>
			{#each options as option (option)}<option value={option}>{option}</option>{/each}
		</select>
	</label>
{/snippet}

{#if isAll && years.first < years.last}
	<div class="flex animate-fade flex-wrap gap-3">
		{@render yearSelect(t.reports.from, list(years.first, to), from, (chosen) =>
			onchoose({ from: chosen === years.first ? undefined : chosen })
		)}
		{@render yearSelect(t.reports.to, list(from, years.last), to, (chosen) =>
			onchoose({ to: chosen === years.last ? undefined : chosen })
		)}
	</div>
{/if}

{#if !ratesValid}<RateWarning />{/if}

<ReportChart
	{summary}
	{currency}
	category={choice.category}
	comparable={isAll}
	compared={choice.compared}
	{bars}
	{valuesOf}
	title={t.reports.total[choice.type](isAll ? period : String(year))}
	totalLabel={t.reports.total[choice.type](period)}
	action={isAll ? t.reports.openYear : t.reports.chooseMonth}
	chosen={isAll ? undefined : month ? month - 1 : null}
	onselect={select}
	{onchoose}
>
	{#if month && !isAll}
		<button
			type="button"
			class="min-h-12 rounded-field text-left font-medium text-primary"
			onclick={() => onchoose({ month: undefined })}
		>
			{t.reports.wholeYear(year)}
		</button>
	{:else}
		<p class="text-caption text-muted">
			{isAll ? t.reports.yearHint : t.reports.monthHint}
			{#if isAll && to === thisYear}{t.reports.notOver(thisYear)}{/if}
		</p>
	{/if}
</ReportChart>

<ReportTable
	{categories}
	{currency}
	empty={t.reports.empty[choice.type](period)}
	address={listAddress}
	bind:opened
/>
