<script lang="ts">
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { t } from '#lib/i18n/index.ts';

	let { year = $bindable() }: { year: number } = $props();

	const thisYear = new Date().getFullYear();
	const FIRST = 2000;

	// Newest first. Always contains the chosen year.
	let years = $derived.by(() => {
		const newest = Math.max(thisYear + 1, year);
		const oldest = Math.min(FIRST, year);
		return Array.from({ length: newest - oldest + 1 }, (_, index) => newest - index);
	});
</script>

<div class="grid grid-cols-[48px_minmax(0,1fr)_48px] items-center gap-2">
	<button
		type="button"
		aria-label={t.period.previousYear}
		class="grid size-[48px] place-items-center rounded-field"
		onclick={() => year--}
	>
		<ChevronLeft aria-hidden="true" />
	</button>
	<select aria-label={t.period.year} class="select h-12 w-full text-base" bind:value={year}>
		{#each years as option (option)}<option value={option}>{option}</option>{/each}
	</select>
	<button
		type="button"
		aria-label={t.period.nextYear}
		class="grid size-[48px] place-items-center rounded-field"
		onclick={() => year++}
	>
		<ChevronRight aria-hidden="true" />
	</button>
</div>
