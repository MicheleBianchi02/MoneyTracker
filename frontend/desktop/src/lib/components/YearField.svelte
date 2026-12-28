<script lang="ts">
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { t } from '#lib/i18n/index.ts';
	import IconButton from './IconButton.svelte';

	let { year = $bindable(), wide = false }: { year: number; wide?: boolean } = $props();

	const thisYear = new Date().getFullYear();
	const FIRST = 2000;

	// Newest first. Always contains the chosen year.
	let years = $derived.by(() => {
		const newest = Math.max(thisYear + 1, year);
		const oldest = Math.min(FIRST, year);
		return Array.from({ length: newest - oldest + 1 }, (_, index) => newest - index);
	});
</script>

<div class={['flex items-center gap-1', wide && 'w-full']}>
	<IconButton icon={ChevronLeft} label={t.period.previousYear} onclick={() => year--} />
	<select
		aria-label={t.period.year}
		class={['select h-9 text-sm font-semibold tabular-nums', wide ? 'min-w-0 flex-1' : 'w-24']}
		bind:value={year}
	>
		{#each years as option (option)}<option value={option}>{option}</option>{/each}
	</select>
	<IconButton icon={ChevronRight} label={t.period.nextYear} onclick={() => year++} />
</div>
