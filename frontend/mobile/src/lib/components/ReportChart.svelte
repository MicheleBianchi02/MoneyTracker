<!-- A year month by month, of everything or of one category. -->
<script lang="ts">
	import {
		isSameCategory,
		monthlyTotals,
		reportCategories,
		type ReportCategory,
		type Summary,
		type TransactionType
	} from '@moneytracker/core';
	import { formatMonth, t } from '#lib/i18n/index.ts';
	import Amount from './Amount.svelte';
	import BarChart from './BarChart.svelte';

	type Props = {
		summary: Summary;
		year: number;
		type: TransactionType;
		/** 1 to 12. */
		month: number | undefined;
		category: ReportCategory | undefined;
		currency: string;
		onchoose: (
			change: { month: number | undefined } | { category: ReportCategory | undefined }
		) => unknown;
	};

	let { summary, year, type, month, category, currency, onchoose }: Props = $props();

	let categories = $derived(reportCategories(summary, category));
	/** Position in categories. -1: all of them. */
	let chosen = $derived(
		category ? categories.findIndex((other) => isSameCategory(other, category)) : -1
	);
	let months = $derived(monthlyTotals(summary, year, category));
	let total = $derived(
		month ? (months[month - 1] ?? 0) : months.reduce((sum, value) => sum + value, 0)
	);

	const label = ({ primary, secondary }: ReportCategory) =>
		secondary === undefined
			? primary
			: t.reports.subcategory(primary, secondary ?? t.reports.noSubcategory);
	let title = $derived(t.reports.total[type](String(year)));
</script>

<section class="animate-fade surface p-4 pb-2">
	<select
		aria-label={t.reports.chartCategory}
		class="select mb-4 h-12 w-full text-base"
		bind:value={() => chosen, (index: number) => void onchoose({ category: categories[index] })}
	>
		<option value={-1}>{t.reports.allCategories}</option>
		{#each categories as option, index (index)}
			<option value={index}>{label(option)}</option>
		{/each}
	</select>
	<div aria-live="polite">
		<h2 class="text-caption text-muted">
			{t.reports.total[type](month ? formatMonth(year, month) : String(year))}
		</h2>
		<p class="text-[min(1.75rem,9vw)] leading-tight font-bold break-words">
			<Amount value={total} {currency} tone="unsigned" />
		</p>
	</div>
	<div class="mt-5">
		<BarChart
			title={category ? `${title} · ${label(category)}` : title}
			values={months}
			{currency}
			selected={month}
			onselect={(choice: number | undefined) => onchoose({ month: choice })}
		/>
	</div>
	<div class="flex min-h-12 items-center">
		{#if month}
			<button
				type="button"
				class="min-h-12 rounded-field text-left font-medium text-primary"
				onclick={() => onchoose({ month: undefined })}
			>
				{t.reports.wholeYear(year)}
			</button>
		{:else}
			<p class="text-caption text-muted">{t.reports.monthHint}</p>
		{/if}
	</div>
</section>
