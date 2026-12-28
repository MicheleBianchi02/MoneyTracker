<!-- A small line without scale, for the direction of an amount over the months. -->
<script lang="ts">
	import { chartRange, type Month } from '@moneytracker/core';
	import { formatMonth, t } from '#lib/i18n/index.ts';
	import Amount from './Amount.svelte';
	import ChartTooltip from './ChartTooltip.svelte';

	type Props = {
		/** What the values are, e.g. "Balance". */
		name: string;
		months: Month[];
		values: number[];
		currency: string;
		tone?: 'plain' | 'unsigned';
	};

	let { name, months, values, currency, tone = 'unsigned' }: Props = $props();

	let lines = $derived(chartRange(Math.min(0, ...values), Math.max(...values)));
	let low = $derived(lines[0] ?? 0);
	let high = $derived(lines.at(-1) ?? 1);
	const x = (index: number) => (index / (values.length - 1)) * 100;
	const y = (value: number) => ((high - value) / (high - low)) * 100;
	let path = $derived(
		values.map((value, index) => `${index ? 'L' : 'M'}${x(index)} ${y(value)}`).join('')
	);

	let pointed = $state<number>();
	let marked = $derived(pointed ?? values.length - 1);
	let name12 = $derived.by(() => {
		const [first, last] = [months[0], months.at(-1)];
		if (!first || !last) return name;
		return t.dashboard.trend(
			name,
			formatMonth(first.year, first.month),
			formatMonth(last.year, last.month)
		);
	});

	function point(event: PointerEvent & { currentTarget: HTMLElement }) {
		const { left, width } = event.currentTarget.getBoundingClientRect();
		const index = Math.round(((event.clientX - left) / width) * (values.length - 1));
		pointed = Math.min(Math.max(index, 0), values.length - 1);
	}
</script>

<div
	role="img"
	aria-label={name12}
	class="relative h-10"
	onpointermove={point}
	onpointerleave={() => (pointed = undefined)}
>
	<svg
		viewBox="0 0 100 100"
		preserveAspectRatio="none"
		class="absolute inset-0 size-full overflow-visible"
		fill="none"
		stroke="currentColor"
		stroke-linejoin="round"
		stroke-linecap="round"
	>
		<path d="{path}V{y(0)}H0Z" fill="currentColor" fill-opacity="0.12" stroke="none" />
		<path d={path} stroke-width="2" vector-effect="non-scaling-stroke" />
	</svg>
	<span
		class="absolute size-2 -translate-1/2 rounded-full bg-current"
		style:left="{x(marked)}%"
		style:top="{y(values[marked] ?? 0)}%"
	></span>
	{#if pointed !== undefined && months[pointed]}
		{const month = $derived(months[pointed])}
		<ChartTooltip x={x(pointed)}>
			{#if month}<p class="text-muted">{formatMonth(month.year, month.month)}</p>{/if}
			<p class="font-semibold"><Amount value={values[pointed] ?? 0} {currency} {tone} /></p>
		</ChartTooltip>
	{/if}
</div>
