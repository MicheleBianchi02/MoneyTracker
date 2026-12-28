<!--
	The chosen month is part of the address, so coming back from another screen keeps it.
	The left and right arrow keys change it too.
-->
<script lang="ts">
	import { addMonths, type Month } from '@moneytracker/core';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { formatMonth, t } from '#lib/i18n/index.ts';
	import { isTaken } from '#lib/keys.ts';
	import Button from './Button.svelte';
	import IconButton from './IconButton.svelte';
	import MonthGrid from './MonthGrid.svelte';
	import Popover from './Popover.svelte';

	let { value, onchange }: { value: Month; onchange: (month: Month) => void } = $props();

	const now = new Date();
	const thisMonth = { year: now.getFullYear(), month: now.getMonth() + 1 };

	function onkeydown(event: KeyboardEvent) {
		if (isTaken(event) || event.shiftKey) return;
		if (event.key === 'ArrowLeft') onchange(addMonths(value, -1));
		else if (event.key === 'ArrowRight') onchange(addMonths(value, 1));
	}
</script>

<svelte:window {onkeydown} />

<div class="flex items-center gap-1">
	<IconButton
		icon={ChevronLeft}
		label={t.dashboard.previousMonth}
		onclick={() => onchange(addMonths(value, -1))}
	/>
	<h1 aria-live="polite">
		<Popover label={t.dashboard.chooseMonth} text={formatMonth(value.year, value.month)} large>
			{#snippet children(close: () => void)}
				<MonthGrid
					{value}
					onpick={(month: Month) => {
						close();
						onchange(month);
					}}
				/>
			{/snippet}
		</Popover>
	</h1>
	<IconButton
		icon={ChevronRight}
		label={t.dashboard.nextMonth}
		onclick={() => onchange(addMonths(value, 1))}
	/>
	{#if value.year !== thisMonth.year || value.month !== thisMonth.month}
		<Button variant="ghost" onclick={() => onchange(thisMonth)}>{t.dashboard.thisMonth}</Button>
	{/if}
</div>
