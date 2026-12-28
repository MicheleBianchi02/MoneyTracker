<!-- Every day of a year as a square: the darker, the higher the amount. -->
<script lang="ts">
	import { shadeLevels, toIsoDate } from '@moneytracker/core';
	import { amountText } from '#lib/amount-text.ts';
	import { formatFullDate, monthName, t } from '#lib/i18n/index.ts';
	import Amount from './Amount.svelte';
	import ChartTooltip from './ChartTooltip.svelte';

	type Props = {
		title: string;
		year: number;
		/** By date. Days without an amount are missing. */
		days: Map<string, number>;
		currency: string;
		/** Fades the other months. */
		month: number | undefined;
		/** Where the transactions of a day are. Already resolved. */
		address: (date: string) => string;
	};

	let { title, year, days, currency, month, address }: Props = $props();

	const LEVELS = 4;
	const WEEKS = 54; // the most a year can touch

	let shade = $derived(shadeLevels(days.values(), LEVELS));
	const color = (level: number) =>
		level === 0
			? 'color-mix(in oklab, var(--color-base-300) 55%, transparent)'
			: `color-mix(in oklab, var(--color-primary) ${10 + (level * 90) / LEVELS}%, var(--color-base-100))`;

	let cells = $derived.by(() => {
		const offset = (new Date(year, 0, 1).getDay() + 6) % 7; // Monday first
		const length = new Date(year, 1, 29).getMonth() === 1 ? 366 : 365;
		return Array.from({ length }, (_, index) => {
			const day = new Date(year, 0, index + 1);
			const place = index + offset;
			return {
				date: toIsoDate(day),
				month: day.getMonth() + 1,
				isFirst: day.getDate() === 1,
				week: Math.floor(place / 7),
				weekday: place % 7
			};
		});
	});
	let highest = $derived([...days].reduce((a, b) => (b[1] > a[1] ? b : a), ['', 0]));

	let pointed = $state<(typeof cells)[number]>();

	/** 1 January 2024 was a Monday. */
	const weekdayName = (index: number) => formatFullDate(`2024-01-0${index + 1}`).slice(0, 3);
</script>

<!-- eslint-disable svelte/no-navigation-without-resolve -- the caller resolves them -->
<div class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 text-tiny text-muted" aria-hidden="true">
	<div
		class="col-start-2 mb-1 grid gap-0.5"
		style:grid-template-columns="repeat({WEEKS}, minmax(0, 1fr))"
	>
		{#each cells.filter(({ isFirst }) => isFirst) as { month: number, week } (number)}
			<span class="row-start-1 whitespace-nowrap" style:grid-column="{week + 1} / span 4">
				{monthName(number, 'short')}
			</span>
		{/each}
	</div>
	<div class="grid grid-rows-7 items-center gap-0.5 leading-none">
		{#each { length: 7 }, index (index)}
			<span class={[index % 2 === 1 && 'invisible']}>{weekdayName(index)}</span>
		{/each}
	</div>
	<div
		class="relative grid grid-flow-col grid-rows-7 gap-0.5"
		style:grid-template-columns="repeat({WEEKS}, minmax(0, 1fr))"
		role="presentation"
		onpointerleave={() => (pointed = undefined)}
	>
		{#each cells as cell (cell.date)}
			<!-- Not in the order of the Tab key: a year would take 365 presses. -->
			<a
				href={address(cell.date)}
				tabindex="-1"
				aria-label={cell.date}
				class={[
					'aspect-square rounded-[3px] transition-opacity hover:outline-2 hover:outline-offset-0 hover:outline-base-content',
					month !== undefined && cell.month !== month && 'opacity-30'
				]}
				style:background={color(shade(days.get(cell.date) ?? 0))}
				style:grid-row={cell.weekday + 1}
				style:grid-column={cell.week + 1}
				onpointerenter={() => (pointed = cell)}
			></a>
		{/each}
		{#if pointed}
			<ChartTooltip x={((pointed.week + 0.5) / WEEKS) * 100} y={(pointed.weekday / 7) * 100}>
				<p class="text-muted">{formatFullDate(pointed.date)}</p>
				<p class="font-semibold">
					<Amount value={days.get(pointed.date) ?? 0} {currency} tone="unsigned" />
				</p>
			</ChartTooltip>
		{/if}
	</div>
</div>
<!-- eslint-enable svelte/no-navigation-without-resolve -->

<div class="mt-3 flex flex-wrap items-center justify-between gap-2 text-caption text-muted">
	<p aria-label={title}>
		{#if highest[1] > 0}
			{t.reports.calendarNote(formatFullDate(highest[0]), amountText(highest[1], currency))}
		{/if}
	</p>
	<p class="flex items-center gap-1" aria-hidden="true">
		{t.reports.calendarLow}
		{#each { length: LEVELS + 1 }, level (level)}
			<span class="size-3 rounded-[3px]" style:background={color(level)}></span>
		{/each}
		{t.reports.calendarHigh}
	</p>
</div>
