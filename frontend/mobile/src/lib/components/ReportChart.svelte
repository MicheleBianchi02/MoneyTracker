<!-- The chart of a report, with the choice of what it shows. -->
<script lang="ts">
	import { reportCategories, type ReportCategory, type Summary } from '@moneytracker/core';
	import type { ComponentProps, Snippet } from 'svelte';
	import { formatCategory, t } from '#lib/i18n/index.ts';
	import type { ReportChoice } from '#lib/report-address.ts';
	import Amount from './Amount.svelte';
	import BarChart from './BarChart.svelte';
	import ReportCategorySelect from './ReportCategorySelect.svelte';

	/** Passed on to the chart as they are. */
	type ChartProps = Pick<ComponentProps<typeof BarChart>, 'title' | 'action' | 'bars' | 'onselect'>;
	type Props = ChartProps & {
		currency: string;
		/** Position of the chosen bar, or null. Left out if a bar doesn't stay chosen. */
		chosen: number | null | undefined;
		summary: Summary;
		category: ReportCategory | undefined;
		/** Whether a second category can be shown next to the first. */
		comparable: boolean;
		compared: ReportCategory | undefined;
		/** One amount per bar, of a category or of all. */
		valuesOf: (category: ReportCategory | undefined) => number[];
		/** Says what the total above the chart is. */
		totalLabel: string;
		onchoose: (change: Partial<ReportChoice>) => unknown;
		/** Shown below the chart. */
		children: Snippet;
	};

	let {
		summary,
		category,
		comparable,
		compared,
		valuesOf,
		totalLabel,
		onchoose,
		children,
		chosen,
		currency,
		...chart
	}: Props = $props();

	const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
	const line = (shown: ReportCategory | undefined, color: string) => {
		const values = valuesOf(shown);
		return {
			name: shown ? formatCategory(shown) : t.reports.allCategories,
			color,
			values,
			total: typeof chosen === 'number' ? (values[chosen] ?? 0) : sum(values)
		};
	};
	let first = $derived(line(category, 'bg-primary'));
	let series = $derived(
		comparable && category && compared ? [first, line(compared, 'bg-compare')] : [first]
	);
</script>

<section class="animate-fade surface p-4 pb-2">
	<div class="mb-4 flex flex-col gap-2">
		<ReportCategorySelect
			label={t.reports.chartCategory}
			none={t.reports.allCategories}
			categories={reportCategories(summary, category)}
			value={category}
			onchange={(choice: ReportCategory | undefined) => onchoose({ category: choice })}
		/>
		{#if comparable && category}
			<ReportCategorySelect
				label={t.reports.compareWith}
				none="{t.reports.compareWith}: {t.reports.nothing}"
				categories={reportCategories(summary, compared)}
				value={compared}
				onchange={(choice: ReportCategory | undefined) => onchoose({ compared: choice })}
			/>
		{/if}
	</div>
	<div aria-live="polite">
		<h2 class="text-caption text-muted">{totalLabel}</h2>
		{#if series.length === 1}
			<p class="text-[min(1.75rem,9vw)] leading-tight font-bold break-words">
				<Amount value={first.total} {currency} tone="unsigned" />
			</p>
		{:else}
			<!-- Also says which colour is which. -->
			<dl class="mt-1 flex flex-col gap-1">
				{#each series as { name, color, total } (color)}
					<div class="flex flex-wrap items-center gap-x-2">
						<dt class="flex min-w-0 items-center gap-2">
							<span class="size-3 shrink-0 rounded-[4px] {color}" aria-hidden="true"></span>
							<span class="min-w-0 break-words">{name}</span>
						</dt>
						<dd class="ml-auto font-semibold">
							<Amount value={total} {currency} tone="unsigned" />
						</dd>
					</div>
				{/each}
			</dl>
		{/if}
	</div>
	<!-- Wider than the rest of the card: on a small phone, each month needs 24px to be easy to tap. -->
	<div class="-mx-3 mt-5">
		<BarChart {...chart} {chosen} {series} {currency} />
	</div>
	<div class="flex min-h-12 items-center">{@render children()}</div>
</section>
