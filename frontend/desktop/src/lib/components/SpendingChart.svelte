<!--
	Spending added up day by day, against the month before. Both lines are read at the
	same day, so half a month is never compared with a whole one.
-->
<script lang="ts">
	import { addMonths, chartScale, daysInMonth, type Month } from '@moneytracker/core';
	import { monthName, t } from '#lib/i18n/index.ts';
	import Amount from './Amount.svelte';
	import ChartFrame from './ChartFrame.svelte';

	type Props = {
		month: Month;
		currency: string;
		/** Totals from day 1. Ends today in the current month. */
		current: number[];
		previous: number[];
	};

	let { month, currency, current, previous }: Props = $props();

	let lastDay = $derived(current.length);
	/** Without the pointer on the chart, the last day. */
	let day = $derived(lastDay);
	let previousDay = $derived(Math.min(day, previous.length));
	let previousMonth = $derived(addMonths(month, -1));
	let days = $derived(Math.max(daysInMonth(month), previous.length));
	let lines = $derived(chartScale(Math.max(current.at(-1) ?? 0, previous.at(-1) ?? 0)));

	const x = (someDay: number) => ((someDay - 1) / (days - 1)) * 100;
	const line = (totals: number[], y: (value: number) => number) =>
		totals.map((total, index) => `${index ? 'L' : 'M'}${x(index + 1)} ${y(total)}`).join('');

	let series = $derived([
		{ month, until: day, value: current[day - 1] ?? 0, dot: 'bg-primary' },
		{
			month: previousMonth,
			until: previousDay,
			value: previous[previousDay - 1] ?? 0,
			dot: 'bg-muted'
		}
	]);
	const span = (until: number, { month: number }: Month) =>
		`${until > 1 ? '1–' : ''}${until} ${monthName(number, 'long')}`;

	function point(event: PointerEvent & { currentTarget: HTMLElement }) {
		const { left, width } = event.currentTarget.getBoundingClientRect();
		const pointed = Math.round(((event.clientX - left) / width) * (days - 1)) + 1;
		day = Math.min(Math.max(pointed, 1), lastDay);
	}
</script>

<dl class="mb-5 flex flex-wrap gap-x-8 gap-y-1">
	{#each series as { month: shown, until, value, dot }, index (index)}
		<div>
			<dt class="flex items-center gap-2 text-caption text-muted">
				<span class="h-0.5 w-4 rounded-full {dot}" aria-hidden="true"></span>
				{span(until, shown)}
			</dt>
			<dd class={['text-base', index === 0 ? 'font-semibold' : 'text-muted']}>
				<Amount {value} {currency} tone="unsigned" />
			</dd>
		</div>
	{/each}
</dl>

<ChartFrame
	{lines}
	size="h-60 rounded-sm has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-primary"
	onpointermove={point}
	onpointerleave={() => (day = lastDay)}
>
	{#snippet children(y: (value: number) => number)}
		<svg
			viewBox="0 0 100 100"
			preserveAspectRatio="none"
			class="absolute inset-0 size-full animate-fade overflow-visible"
			fill="none"
			stroke-width="2"
			stroke-linejoin="round"
			stroke-linecap="round"
			aria-hidden="true"
		>
			<path d="{line(current, y)}V100H0Z" class="fill-primary/10" stroke="none" />
			<path d={line(previous, y)} class="stroke-muted" vector-effect="non-scaling-stroke" />
			<path d={line(current, y)} class="stroke-primary" vector-effect="non-scaling-stroke" />
		</svg>
		<!-- Outside the drawing, which would stretch the dots. -->
		<div aria-hidden="true">
			<span class="absolute inset-y-0 w-px bg-muted/50" style:left="{x(day)}%"></span>
			{#each series.toReversed() as { until, value, dot } (dot)}
				<span
					class="absolute size-2.5 -translate-1/2 rounded-full ring-2 ring-base-100 {dot}"
					style:left="{x(until)}%"
					style:top="{y(value)}%"
				></span>
			{/each}
		</div>
		<!-- An invisible slider with the same day, for the keyboard and screen readers. -->
		<input
			type="range"
			min="1"
			max={lastDay}
			bind:value={day}
			aria-label={t.dashboard.chartDay}
			aria-valuetext={span(day, month)}
			class="pointer-events-none absolute inset-0 m-0 size-full opacity-0"
		/>
	{/snippet}
	{#snippet labels()}
		<div aria-hidden="true">
			{#each [1, 5, 10, 15, 20, 25, daysInMonth(month)] as label (label)}
				<span class="absolute -translate-x-1/2" style:left="{x(label)}%">{label}</span>
			{/each}
		</div>
	{/snippet}
</ChartFrame>
