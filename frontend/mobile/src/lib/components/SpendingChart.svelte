<!--
	Spending added up day by day, against the month before. Both lines are read at the
	same day, so half a month is never compared with a whole one.
-->
<script lang="ts">
	import { addMonths, daysInMonth, type Month } from '@moneytracker/core';
	import { formatCompact, monthName, t } from '#lib/i18n/index.ts';
	import Amount from './Amount.svelte';

	type Props = {
		month: Month;
		currency: string;
		/** Totals from day 1. Ends today in the current month. */
		current: number[];
		previous: number[];
	};

	let { month, currency, current, previous }: Props = $props();

	const HEIGHT = 100; // of the drawing, which is stretched to the size of the box

	let lastDay = $derived(current.length);
	let day = $derived(lastDay);
	let previousDay = $derived(Math.min(day, previous.length));
	let previousMonth = $derived(addMonths(month, -1));
	let days = $derived(Math.max(daysInMonth(month), previous.length));

	/** A round distance between the grid lines, so that there are two to four. */
	let step = $derived.by(() => {
		const highest = Math.max(current.at(-1) ?? 0, previous.at(-1) ?? 0, 1);
		const power = 10 ** Math.floor(Math.log10(highest / 2));
		return power * ([5, 2, 1].find((factor) => factor * power <= highest / 2) ?? 1);
	});
	let top = $derived(
		Math.ceil(Math.max(current.at(-1) ?? 0, previous.at(-1) ?? 0, 1) / step) * step
	);
	let gridLines = $derived(
		Array.from({ length: Math.round(top / step) + 1 }, (_, index) => index * step)
	);

	const x = (someDay: number) => ((someDay - 1) / (days - 1)) * 100;
	const y = (value: number) => HEIGHT - (value / top) * HEIGHT;
	const line = (totals: number[]) =>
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
</script>

<dl class="flex flex-col gap-1">
	{#each series as { month: shown, until, value, dot }, index (index)}
		<div class="flex flex-wrap items-center gap-x-2">
			<dt class="flex items-center gap-2 text-caption text-muted">
				<span class="h-0.5 w-4 rounded-full {dot}" aria-hidden="true"></span>
				{span(until, shown)}
			</dt>
			<dd class={['ml-auto', index === 0 ? 'font-semibold' : 'text-muted']}>
				<Amount {value} {currency} tone="unsigned" />
			</dd>
		</div>
	{/each}
</dl>

<div class="mt-4 grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 text-[11px] text-muted">
	<div class="relative w-8" aria-hidden="true">
		{#each gridLines as value (value)}
			<span class="absolute right-0 -translate-y-1/2 tabular-nums" style:top="{y(value)}%">
				{formatCompact(value)}
			</span>
		{/each}
	</div>
	<div
		class="relative mr-1.5 h-32 rounded-sm has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-primary"
	>
		<svg
			viewBox="0 0 100 {HEIGHT}"
			preserveAspectRatio="none"
			class="absolute inset-0 size-full overflow-visible"
			fill="none"
			stroke-width="2"
			stroke-linejoin="round"
			stroke-linecap="round"
			aria-hidden="true"
		>
			{#each gridLines as value (value)}
				<path
					d="M0 {y(value)}H100"
					class="stroke-base-300"
					stroke-width="1"
					vector-effect="non-scaling-stroke"
				/>
			{/each}
			<path d="{line(current)}V{HEIGHT}H0Z" class="fill-primary/10" stroke="none" />
			<path d={line(previous)} class="stroke-muted" vector-effect="non-scaling-stroke" />
			<path d={line(current)} class="stroke-primary" vector-effect="non-scaling-stroke" />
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
		<!-- An invisible slider picks the day: it brings touch, keyboard and screen readers. -->
		<input
			type="range"
			min="1"
			max={lastDay}
			bind:value={day}
			aria-label={t.home.chartDay}
			aria-valuetext={span(day, month)}
			class="absolute inset-y-0 left-0 m-0 h-full cursor-pointer opacity-0"
			style:width="{x(lastDay)}%"
		/>
	</div>
	<div class="relative col-start-2 mt-2 mr-1.5 h-4" aria-hidden="true">
		{#each [1, 10, 20, daysInMonth(month)] as label (label)}
			<span class="absolute -translate-x-1/2" style:left="{x(label)}%">{label}</span>
		{/each}
	</div>
</div>
