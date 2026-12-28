<!-- The period of the transaction list. A choice takes effect at once. -->
<script lang="ts">
	import { isIsoDate, type Month, type Period } from '@moneytracker/core';
	import CalendarDays from '@lucide/svelte/icons/calendar-days';
	import { formatDate, formatMonth, t } from '#lib/i18n/index.ts';
	import Alert from './Alert.svelte';
	import Button from './Button.svelte';
	import MonthGrid from './MonthGrid.svelte';
	import Popover from './Popover.svelte';
	import Segmented from './Segmented.svelte';
	import TextField from './TextField.svelte';
	import YearField from './YearField.svelte';

	let { period, onchange }: { period: Period; onchange: (period: Period) => unknown } = $props();

	const kinds: Period['kind'][] = ['all', 'month', 'year', 'custom'];

	/** What the panel shows, which may not be chosen yet. */
	let kind = $derived(period.kind);
	let begin = $derived(period.kind === 'custom' ? period.begin : '');
	let end = $derived(period.kind === 'custom' ? period.end : '');
	let datesInvalid = $state(false);

	let year = $derived.by(() => {
		if (period.kind === 'month' || period.kind === 'year') return period.year;
		return new Date().getFullYear();
	});
	let text = $derived.by(() => {
		switch (period.kind) {
			case 'all':
				return t.period.any;
			case 'month':
				return formatMonth(period.year, period.month);
			case 'year':
				return String(period.year);
			case 'custom':
				return `${formatDate(period.begin)} – ${formatDate(period.end)}`;
		}
	});

	function chooseKind(choice: Period['kind']) {
		kind = choice;
		datesInvalid = false;
		if (choice === 'all') void onchange({ kind: 'all' });
		if (choice === 'year') void onchange({ kind: 'year', year });
	}

	function applyDates(event: SubmitEvent, close: () => void) {
		event.preventDefault();
		datesInvalid = !(isIsoDate(begin) && isIsoDate(end) && begin <= end);
		if (datesInvalid) return;
		void onchange({ kind: 'custom', begin, end });
		close();
	}
</script>

<Popover label={t.period.label} {text} icon={CalendarDays} active={period.kind !== 'all'}>
	{#snippet children(close: () => void)}
		<Segmented
			name="period"
			label={t.period.label}
			wide
			options={kinds.map((value) => ({ value, label: t.period.kinds[value] }))}
			value={kind}
			onchange={chooseKind}
		/>
		<div class="mt-3">
			{#if kind === 'all'}
				<p class="px-1 text-caption text-muted">{t.period.anyText}</p>
			{:else if kind === 'month'}
				<MonthGrid
					value={period.kind === 'month' ? period : undefined}
					shown={year}
					onpick={(month: Month) => {
						void onchange({ kind: 'month', ...month });
						close();
					}}
				/>
			{:else if kind === 'year'}
				<YearField
					wide
					bind:year={() => year, (choice) => void onchange({ kind: 'year', year: choice })}
				/>
			{:else}
				<form class="flex flex-col gap-3" novalidate onsubmit={(event) => applyDates(event, close)}>
					<TextField type="date" label={t.period.from} bind:value={begin} />
					<TextField type="date" label={t.period.to} bind:value={end} />
					{#if datesInvalid}<Alert message={t.period.invalid} />{/if}
					<Button type="submit" wide>{t.period.apply}</Button>
				</form>
			{/if}
		</div>
	{/snippet}
</Popover>
