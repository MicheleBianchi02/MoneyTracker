<!-- The chosen month is part of the address, so coming back from another screen keeps it. -->
<script lang="ts">
	import { addMonths, monthKey, type Month } from '@moneytracker/core';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { formatMonth, t } from '#lib/i18n/index.ts';
	import { closeSheet, closeSheetAndGo, openSheet } from '#lib/sheet.ts';
	import BottomSheet from './BottomSheet.svelte';
	import MonthGrid from './MonthGrid.svelte';

	let { value }: { value: Month } = $props();

	const address = ({ year, month }: Month) =>
		resolve(`/(app)/(tabs)?month=${monthKey(year, month)}`);
</script>

<!-- replacestate: Back leaves the screen instead of undoing each month. -->
<div
	class="grid grid-cols-[48px_minmax(0,1fr)_48px] items-center"
	data-sveltekit-replacestate
	data-sveltekit-reset="false"
>
	<!-- eslint-disable svelte/no-navigation-without-resolve -- address() resolves them -->
	<a
		href={address(addMonths(value, -1))}
		aria-label={t.home.previousMonth}
		class="grid size-[48px] place-items-center rounded-field"
	>
		<ChevronLeft aria-hidden="true" />
	</a>
	<!-- 8vw: with large text, a long month still fits between the arrows. -->
	<h1 class="text-center text-[min(1.375rem,8vw)]" aria-live="polite">
		<button
			type="button"
			aria-haspopup="dialog"
			class="inline-flex min-h-12 items-center gap-0.5 rounded-field"
			onclick={() => openSheet('month')}
		>
			{formatMonth(value.year, value.month)}
			<ChevronDown size={18} class="shrink-0 text-muted" aria-hidden="true" />
		</button>
	</h1>
	<a
		href={address(addMonths(value, 1))}
		aria-label={t.home.nextMonth}
		class="grid size-[48px] place-items-center rounded-field"
	>
		<ChevronRight aria-hidden="true" />
	</a>
	<!-- eslint-enable svelte/no-navigation-without-resolve -->
</div>

<BottomSheet open={page.state.sheet === 'month'} title={t.period.chooseMonth} onclose={closeSheet}>
	<div class="mt-4">
		<!-- Created again each time, so it opens on the month being shown. -->
		{#key page.state.sheet}
			<MonthGrid {value} onpick={(month: Month) => closeSheetAndGo(address(month))} />
		{/key}
	</div>
</BottomSheet>
