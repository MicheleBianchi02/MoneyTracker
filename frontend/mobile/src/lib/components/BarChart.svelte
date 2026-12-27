<!-- The twelve months of a year. Pressing a bar chooses its month, pressing it again none. -->
<script lang="ts">
	import { chartScale } from '@moneytracker/core';
	import { formatCompact, monthName, t } from '#lib/i18n/index.ts';
	import Amount from './Amount.svelte';

	type Props = {
		/** Says what the amounts are. */
		title: string;
		/** Twelve amounts, January first. */
		values: number[];
		currency: string;
		/** 1 to 12. */
		selected: number | undefined;
		onselect: (month: number | undefined) => unknown;
	};

	let { title, values, currency, selected, onselect }: Props = $props();

	let gridLines = $derived(chartScale(Math.max(...values)));
	/** Its position in values. */
	let chosen = $derived(selected === undefined ? undefined : selected - 1);
	/** Percentage of the height. */
	const height = (value: number) => (Math.max(value, 0) / (gridLines.at(-1) ?? 1)) * 100;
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
		<div role="group" aria-label={t.reports.chooseMonth} class="relative flex">
			{#each values as value, index (index)}
				<button
					type="button"
					aria-label={monthName(index + 1, 'long')}
					aria-pressed={index === chosen}
					class="flex min-w-0 flex-1 flex-col items-center rounded-sm"
					onclick={() => onselect(index === chosen ? undefined : index + 1)}
				>
					<span class="flex h-[160px] w-full items-end justify-center px-px">
						<span
							class={[
								'w-full max-w-4 origin-bottom animate-grow rounded-t-[4px]',
								chosen === undefined || index === chosen ? 'bg-primary' : 'bar-faded',
								value > 0 && 'min-h-0.5'
							]}
							style:height="{height(value)}%"
						></span>
					</span>
					<span class={['py-2', index === chosen && 'font-bold text-primary']}>
						{monthName(index + 1, 'narrow')}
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
		<tbody>
			{#each values as value, index (index)}
				<tr>
					<th scope="row">{monthName(index + 1, 'long')}</th>
					<td><Amount {value} {currency} tone="unsigned" /></td>
				</tr>
			{/each}
		</tbody>
	</table>
</div>
