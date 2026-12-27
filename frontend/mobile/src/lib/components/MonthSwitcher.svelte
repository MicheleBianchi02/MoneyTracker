<!-- The chosen month is part of the address, so coming back from another screen keeps it. -->
<script lang="ts">
	import { addMonths, monthKey, type Month } from '@moneytracker/core';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { resolve } from '$app/paths';
	import { formatMonth, t } from '#lib/i18n/index.ts';

	let { value }: { value: Month } = $props();

	function key(delta: number) {
		const { year, month } = addMonths(value, delta);
		return monthKey(year, month);
	}
</script>

<!-- replacestate: Back leaves the screen instead of undoing each month. -->
<div
	class="grid grid-cols-[48px_minmax(0,1fr)_48px] items-center"
	data-sveltekit-replacestate
	data-sveltekit-reset="false"
>
	<a
		href={resolve(`/(app)/(tabs)?month=${key(-1)}`)}
		aria-label={t.home.previousMonth}
		class="grid size-[48px] place-items-center rounded-field"
	>
		<ChevronLeft aria-hidden="true" />
	</a>
	<h1 class="text-center" aria-live="polite">{formatMonth(value.year, value.month)}</h1>
	<a
		href={resolve(`/(app)/(tabs)?month=${key(1)}`)}
		aria-label={t.home.nextMonth}
		class="grid size-[48px] place-items-center rounded-field"
	>
		<ChevronRight aria-hidden="true" />
	</a>
</div>
