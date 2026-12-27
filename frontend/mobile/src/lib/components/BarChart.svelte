<!-- Amounts over time as bars that can be pressed. With two series, two bars side by side. -->
<script lang="ts">
	import { chartScale } from '@moneytracker/core';
	import { formatCompact } from '#lib/i18n/index.ts';
	import Amount from './Amount.svelte';

	type Props = {
		/** Says what the amounts are. */
		title: string;
		/** Says what pressing a bar does. */
		action: string;
		/** Months or years: their name, and the short one below the bar. */
		bars: { name: string; label: string }[];
		/** Each with one amount per bar. color: a background class. */
		series: { name: string; values: number[]; color: string }[];
		currency: string;
		/** Position of the chosen bar, or null. Left out if a bar doesn't stay chosen. */
		chosen?: number | null;
		onselect: (index: number) => unknown;
	};

	let { title, action, bars, series, currency, chosen, onselect }: Props = $props();

	const MOST_LABELS = 12;

	let gridLines = $derived(chartScale(Math.max(...series.flatMap(({ values }) => values))));
	let labelEvery = $derived(Math.ceil(bars.length / MOST_LABELS));
	/** Percentage of the height. */
	const height = (value: number) => (Math.max(value, 0) / (gridLines.at(-1) ?? 1)) * 100;
	const isFaded = (index: number) => typeof chosen === 'number' && index !== chosen;
</script>

<!-- Sized in px: twelve months have no room to grow with the text size. -->
<div class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 text-[11px] text-muted">
	<div class="relative h-[160px] w-[32px]" aria-hidden="true">
		{#each gridLines as value (value)}
			<span class="absolute right-0 translate-y-1/2 tabular-nums" style:bottom="{height(value)}%">
				{formatCompact(value)}
			</span>
		{/each}
	</div>
	<div class="relative">
		<div class="absolute inset-x-0 top-0 h-[160px]" aria-hidden="true">
			{#each gridLines as value (value)}
				<span class="absolute inset-x-0 border-t border-base-300" style:bottom="{height(value)}%"
				></span>
			{/each}
		</div>
		<div role="group" aria-label={action} class="relative flex">
			{#each bars as { name, label }, index (name)}
				<button
					type="button"
					aria-label={name}
					aria-pressed={chosen === undefined ? undefined : index === chosen}
					class="flex min-w-0 flex-1 flex-col items-center rounded-sm"
					onclick={() => onselect(index)}
				>
					<span class="flex h-[160px] w-full items-end justify-center gap-px px-px">
						{#each series as { values, color }, position (position)}
							<span
								class={[
									'w-full max-w-4 origin-bottom animate-grow rounded-t-[4px]',
									isFaded(index) ? 'bar-faded' : color,
									(values[index] ?? 0) > 0 && 'min-h-0.5'
								]}
								style:height="{height(values[index] ?? 0)}%"
							></span>
						{/each}
					</span>
					<!-- With many bars, only some have room for a label. The last one always does. -->
					<span
						class={[
							'py-2 whitespace-nowrap',
							index === chosen && 'font-bold text-primary',
							(bars.length - 1 - index) % labelEvery !== 0 && 'invisible'
						]}
					>
						{label}
					</span>
				</button>
			{/each}
		</div>
	</div>
</div>

<!-- The same amounts for screen readers. -->
<div class="sr-only">
	<table>
		<caption>{title}</caption>
		{#if series.length > 1}
			<thead>
				<tr>
					<td></td>
					{#each series as { name } (name)}<th scope="col">{name}</th>{/each}
				</tr>
			</thead>
		{/if}
		<tbody>
			{#each bars as { name }, index (name)}
				<tr>
					<th scope="row">{name}</th>
					{#each series as { values }, position (position)}
						<td><Amount value={values[index] ?? 0} {currency} tone="unsigned" /></td>
					{/each}
				</tr>
			{/each}
		</tbody>
	</table>
</div>
