<!-- A year and its twelve months. -->
<script lang="ts">
	import type { Month } from '@moneytracker/core';
	import { untrack } from 'svelte';
	import { monthName, t } from '#lib/i18n/index.ts';
	import YearField from './YearField.svelte';

	/** value: the chosen month. shown: the year to start from without one. */
	type Props = { value?: Month; shown?: number; onpick: (month: Month) => void };

	let { value, shown = new Date().getFullYear(), onpick }: Props = $props();

	let year = $state(untrack(() => value?.year ?? shown));
</script>

<YearField bind:year wide />
<div role="group" aria-label={t.period.month} class="mt-2 grid grid-cols-4 gap-1">
	{#each { length: 12 }, index (index)}
		<button
			type="button"
			aria-label={`${monthName(index + 1, 'long')} ${year}`}
			aria-pressed={value?.year === year && value.month === index + 1}
			class="h-9 rounded-field transition-colors hover:bg-base-content/8 aria-pressed:bg-primary aria-pressed:font-semibold aria-pressed:text-primary-content"
			onclick={() => onpick({ year, month: index + 1 })}
		>
			{monthName(index + 1, 'short')}
		</button>
	{/each}
</div>
