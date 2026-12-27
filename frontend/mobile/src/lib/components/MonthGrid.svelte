<!-- A year and its twelve months. The year is a list too, to go back many years at once. -->
<script lang="ts">
	import type { Month } from '@moneytracker/core';
	import { monthName, t } from '#lib/i18n/index.ts';
	import YearField from './YearField.svelte';

	type Props = { value: Month; onpick: (month: Month) => void };

	let { value, onpick }: Props = $props();

	let year = $derived(value.year);
</script>

<YearField bind:year />
<div role="group" aria-label={t.period.month} class="mt-3 grid grid-cols-3 gap-2">
	{#each { length: 12 }, index (index)}
		<button
			type="button"
			aria-label={`${monthName(index + 1, 'long')} ${year}`}
			aria-pressed={value.year === year && value.month === index + 1}
			class="h-12 rounded-field bg-base-200 aria-pressed:bg-primary aria-pressed:font-semibold aria-pressed:text-primary-content"
			onclick={() => onpick({ year, month: index + 1 })}
		>
			{monthName(index + 1, 'short')}
		</button>
	{/each}
</div>
