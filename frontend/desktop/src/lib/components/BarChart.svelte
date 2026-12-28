<!--
	Amounts over months or years as bars that can be pressed: one bar divided by category,
	or a few bars side by side, with an optional line over them.
-->
<script lang="ts">
	import { chartRange } from '@moneytracker/core';
	import { amountText } from '#lib/amount-text.ts';
	import type { ChartColumn, ChartSeries } from '#lib/chart.ts';
	import { t } from '#lib/i18n/index.ts';
	import Amount from './Amount.svelte';
	import ChartFrame from './ChartFrame.svelte';
	import ChartTooltip from './ChartTooltip.svelte';

	type Props = {
		/** Says what pressing a bar does. */
		action: string;
		columns: ChartColumn[];
		series: ChartSeries[];
		/** One on top of the other. Otherwise side by side. */
		stacked?: boolean;
		line?: { name: string; values: number[] };
		currency: string;
		/** Position of the chosen bar, or null. Left out if a bar doesn't stay chosen. */
		chosen?: number | null;
		onselect: (index: number) => unknown;
		/** The key of the series to point out. */
		highlighted?: string;
		onhighlight?: (key: string | undefined) => void;
	};

	let {
		action,
		columns,
		series,
		stacked = false,
		line,
		currency,
		chosen,
		onselect,
		highlighted,
		onhighlight
	}: Props = $props();

	const MOST_LABELS = 16;
	const GAP = 2; // pixels between the parts of a bar

	let pointed = $state<number>();

	const at = ({ values }: { values: number[] }, index: number) => values[index] ?? 0;
	const total = (index: number) => series.reduce((sum, item) => sum + at(item, index), 0);
	let heights = $derived(
		stacked
			? columns.map((_, index) => total(index))
			: series.flatMap(({ values }) => values).concat(line?.values ?? [])
	);
	let lines = $derived(chartRange(Math.min(0, ...heights), Math.max(0, ...heights)));
	let labelEvery = $derived(Math.ceil(columns.length / MOST_LABELS));

	const x = (index: number) => ((index + 0.5) / columns.length) * 100;

	/** The parts of a divided bar, from the bottom up. */
	function parts(index: number) {
		let from = 0;
		return series
			.filter((item) => at(item, index) > 0)
			.map(({ key, color, ...item }) => {
				const start = from;
				from += at(item, index);
				return { key, color, from: start, to: from };
			});
	}

	const description = (index: number) =>
		stacked
			? amountText(total(index), currency)
			: [...series.map((item) => ({ name: item.name, value: at(item, index) }))]
					.concat(line ? [{ name: line.name, value: at(line, index) }] : [])
					.map(({ name, value }) => `${name} ${amountText(value, currency, 'plain')}`)
					.join(', ');

	function change(index: number) {
		const before = columns[index - 1];
		const difference = total(index) - total(index - 1);
		if (!before || Math.abs(difference) < 0.005) return undefined;
		const { more, less } = t.reports.change;
		return (difference > 0 ? more : less)(amountText(difference, currency), before.name);
	}
</script>

{#snippet bar(
	key: string,
	color: string,
	top: number,
	height: number,
	isStart: boolean,
	isEnd: boolean
)}
	<span
		role="presentation"
		class={[
			'absolute inset-x-0 min-h-px origin-bottom animate-grow transition-opacity',
			isEnd && 'rounded-t-[4px]',
			highlighted !== undefined && key !== highlighted && 'opacity-25'
		]}
		style:top="{top}%"
		style:height={isStart ? `${height}%` : `calc(${height}% - ${GAP}px)`}
		style:background={color}
		onpointerenter={() => onhighlight?.(key)}
		onpointerleave={() => onhighlight?.(undefined)}
	></span>
{/snippet}

<ChartFrame {lines} size="min-h-76" grows onpointerleave={() => (pointed = undefined)}>
	{#snippet children(y: (value: number) => number)}
		<div role="group" aria-label={action} class="absolute inset-0 flex">
			{#each columns as { key, name }, index (key)}
				<button
					type="button"
					aria-label="{name}: {description(index)}"
					aria-pressed={chosen === undefined ? undefined : index === chosen}
					class={[
						'relative min-w-0 flex-1 rounded-sm transition-opacity hover:bg-base-content/4',
						typeof chosen === 'number' && index !== chosen && 'opacity-35 hover:opacity-70'
					]}
					onpointerenter={() => (pointed = index)}
					onfocus={() => (pointed = index)}
					onblur={() => (pointed = undefined)}
					onclick={() => onselect(index)}
				>
					<span
						class="absolute inset-y-0 left-1/2 flex w-[min(68%,3.5rem)] -translate-x-1/2 gap-0.5"
					>
						{#if stacked}
							<span class="relative flex-1">
								{#each parts(index) as part, position (part.key)}
									{@render bar(
										part.key,
										part.color,
										y(part.to),
										y(part.from) - y(part.to),
										position === 0,
										position === parts(index).length - 1
									)}
								{/each}
							</span>
						{:else}
							{#each series as item (item.key)}
								<span class="relative flex-1">
									{#if at(item, index) > 0}
										{@render bar(
											item.key,
											item.color,
											y(at(item, index)),
											y(0) - y(at(item, index)),
											true,
											true
										)}
									{/if}
								</span>
							{/each}
						{/if}
					</span>
				</button>
			{/each}
		</div>
		{#if line}
			<div class="pointer-events-none absolute inset-0 animate-fade" aria-hidden="true">
				<svg
					viewBox="0 0 100 100"
					preserveAspectRatio="none"
					class="absolute inset-0 size-full overflow-visible"
					fill="none"
				>
					<path
						d={line.values
							.map((value, index) => `${index ? 'L' : 'M'}${x(index)} ${y(value)}`)
							.join('')}
						class="stroke-base-content"
						stroke-width="2"
						stroke-linejoin="round"
						vector-effect="non-scaling-stroke"
					/>
				</svg>
				{#each line.values as value, index (index)}
					<span
						class="absolute size-2 -translate-1/2 rounded-full bg-base-content ring-2 ring-base-100"
						style:left="{x(index)}%"
						style:top="{y(value)}%"
					></span>
				{/each}
			</div>
		{/if}
		{#if pointed !== undefined && columns[pointed]}
			{const index = $derived(pointed)}
			<ChartTooltip x={x(index)} y={stacked ? Math.max(y(total(index)), 0) : 0}>
				<p class="flex justify-between gap-6">
					<span class="font-semibold">{columns[index]?.name}</span>
					{#if stacked}
						<span class="font-semibold">
							<Amount value={total(index)} {currency} tone="unsigned" />
						</span>
					{/if}
				</p>
				{#if stacked && change(index)}<p class="text-muted">{change(index)}</p>{/if}
				{#if series.length > 1 || !stacked}
					<ul class="mt-1.5 flex flex-col gap-0.5">
						{#each stacked ? series.toReversed() : series as item (item.key)}
							{#if !stacked || at(item, index) > 0}
								<li
									class={['flex items-center gap-2', item.key === highlighted && 'font-semibold']}
								>
									<span class="size-2.5 shrink-0 rounded-[3px]" style:background={item.color}
									></span>
									<span class="min-w-0 truncate">{item.name}</span>
									<span class="ml-auto pl-4">
										<Amount value={at(item, index)} {currency} tone="unsigned" />
									</span>
								</li>
							{/if}
						{/each}
						{#if line}
							<li class="flex items-center gap-2">
								<span class="h-0.5 w-2.5 shrink-0 rounded-full bg-base-content"></span>
								{line.name}
								<span class="ml-auto pl-4 font-semibold">
									<Amount value={at(line, index)} {currency} tone="plain" />
								</span>
							</li>
						{/if}
					</ul>
				{/if}
			</ChartTooltip>
		{/if}
	{/snippet}
	{#snippet labels()}
		<div class="flex" aria-hidden="true">
			{#each columns as { key, label }, index (key)}
				<!-- With many bars, only some have room for a label. The last one always does. -->
				<span
					class={[
						'min-w-0 flex-1 text-center whitespace-nowrap',
						index === chosen && 'font-bold text-primary',
						(columns.length - 1 - index) % labelEvery !== 0 && 'invisible'
					]}
				>
					{label}
				</span>
			{/each}
		</div>
	{/snippet}
</ChartFrame>
