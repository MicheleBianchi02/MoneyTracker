<!-- One line per year from January to December. The latest year stands out. -->
<script lang="ts">
	import { chartScale } from '@moneytracker/core';
	import { monthName, t } from '#lib/i18n/index.ts';
	import Amount from './Amount.svelte';
	import ChartFrame from './ChartFrame.svelte';

	type Props = {
		/** From the first to the last, each with its twelve months. */
		years: { year: number; values: number[] }[];
		currency: string;
	};

	let { years, currency }: Props = $props();

	const FEW = 4; // years that can all have a dot without covering each other
	const now = new Date();
	const x = (index: number) => (index / 11) * 100;

	/** The months still to come are left out of this year's line. */
	let lines = $derived(
		years.map(({ year, values }, index) => ({
			year,
			values: year === now.getFullYear() ? values.slice(0, now.getMonth() + 1) : values,
			isLatest: index === years.length - 1,
			// The older, the paler.
			opacity:
				index === years.length - 1 ? 1 : Math.max(0.9 - (years.length - 2 - index) * 0.2, 0.3)
		}))
	);
	let scale = $derived(chartScale(Math.max(...lines.flatMap(({ values }) => values))));
	let latest = $derived((lines.at(-1)?.values.length ?? 12) - 1);

	let month = $derived(latest);
	let highlighted = $state<number>();

	function point(event: PointerEvent & { currentTarget: HTMLElement }) {
		const { left, width } = event.currentTarget.getBoundingClientRect();
		const pointed = Math.round(((event.clientX - left) / width) * 11);
		month = Math.min(Math.max(pointed, 0), 11);
	}
</script>

<div class="mb-4 flex flex-wrap items-baseline gap-x-5 gap-y-1">
	<p class="w-24 font-medium">{monthName(month + 1, 'long')}</p>
	<dl class="flex flex-wrap gap-x-5 gap-y-1">
		{#each lines.toReversed() as { year, values, isLatest, opacity } (year)}
			<!-- svelte-ignore a11y_no_static_element_interactions -->
			<div
				class="flex items-center gap-2"
				onpointerenter={() => (highlighted = year)}
				onpointerleave={() => (highlighted = undefined)}
			>
				<dt class="flex items-center gap-2 text-caption text-muted">
					<span
						class={['h-0.5 w-4 rounded-full', isLatest ? 'bg-primary' : 'bg-muted']}
						style:opacity
						aria-hidden="true"
					></span>
					{year}
				</dt>
				<dd class={[isLatest && 'font-semibold']}>
					{#if values[month] === undefined}–{:else}
						<Amount value={values[month] ?? 0} {currency} tone="unsigned" />
					{/if}
				</dd>
			</div>
		{/each}
	</dl>
</div>

<ChartFrame
	lines={scale}
	size="h-56 rounded-sm has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-primary"
	onpointermove={point}
	onpointerleave={() => (month = latest)}
>
	{#snippet children(y: (value: number) => number)}
		<svg
			viewBox="0 0 100 100"
			preserveAspectRatio="none"
			class="absolute inset-0 size-full animate-fade overflow-visible"
			fill="none"
			stroke-linejoin="round"
			stroke-linecap="round"
			aria-hidden="true"
		>
			{#each lines as { year, values, isLatest, opacity } (year)}
				<path
					d={values.map((value, index) => `${index ? 'L' : 'M'}${x(index)} ${y(value)}`).join('')}
					class={['transition-opacity', isLatest ? 'stroke-primary' : 'stroke-muted']}
					stroke-width={isLatest || year === highlighted ? 2.5 : 1.75}
					opacity={highlighted === undefined ? opacity : year === highlighted ? 1 : 0.15}
					vector-effect="non-scaling-stroke"
				/>
			{/each}
		</svg>
		<div class="pointer-events-none" aria-hidden="true">
			<span class="absolute inset-y-0 w-px bg-muted/50" style:left="{x(month)}%"></span>
			{#each lines as { year, values, isLatest } (year)}
				{#if values[month] !== undefined && (isLatest || year === highlighted || years.length <= FEW)}
					<span
						class={[
							'absolute size-2 -translate-1/2 rounded-full ring-2 ring-base-100',
							isLatest ? 'bg-primary' : 'bg-muted'
						]}
						style:left="{x(month)}%"
						style:top="{y(values[month] ?? 0)}%"
					></span>
				{/if}
			{/each}
		</div>
		<!-- An invisible slider with the same month, for the keyboard and screen readers. -->
		<input
			type="range"
			min="0"
			max="11"
			bind:value={month}
			aria-label={t.reports.linesMonth}
			aria-valuetext={monthName(month + 1, 'long')}
			class="pointer-events-none absolute inset-0 m-0 size-full opacity-0"
		/>
	{/snippet}
	{#snippet labels()}
		<div aria-hidden="true">
			{#each { length: 12 }, index (index)}
				<span
					class={[
						'absolute',
						index === 0 ? '' : index === 11 ? '-translate-x-full' : '-translate-x-1/2'
					]}
					style:left="{x(index)}%"
				>
					{monthName(index + 1, 'short')}
				</span>
			{/each}
		</div>
	{/snippet}
</ChartFrame>
