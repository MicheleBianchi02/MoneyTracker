<script lang="ts">
	import { errorMessage, type TransactionType } from '@moneytracker/core';
	import ChartColumn from '@lucide/svelte/icons/chart-column';
	import { beforeNavigate, goto, invalidate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import CurrencyPill from '#lib/components/CurrencyPill.svelte';
	import ErrorState from '#lib/components/ErrorState.svelte';
	import Report from '#lib/components/Report.svelte';
	import Segmented from '#lib/components/Segmented.svelte';
	import Skeleton from '#lib/components/Skeleton.svelte';
	import StateMessage from '#lib/components/StateMessage.svelte';
	import YearField from '#lib/components/YearField.svelte';
	import { t } from '#lib/i18n/index.ts';
	import { parseReportChoice, reportQuery, type ReportChoice } from '#lib/report-address.ts';
	import { reportMemory } from '#lib/report-memory.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let { view, year, type, codes, currency, chosenCurrency } = $derived(data);
	let choice = $derived<ReportChoice>({
		...parseReportChoice(page.url.searchParams),
		view,
		year,
		type,
		currency: chosenCurrency
	});

	const types: TransactionType[] = ['expense', 'income'];
	const views: ReportChoice['view'][] = ['year', 'years'];
	/** Names of the open categories of the table. */
	let opened = $state(reportMemory.opened);
	reportMemory.opened = [];

	const address = (change: Partial<ReportChoice>) =>
		resolve(`/(app)/(tabs)/reports?${reportQuery({ ...choice, ...change })}`);

	/** Everything chosen is part of the address, so a reload or coming back keeps it. */
	const choose = (change: Partial<ReportChoice>) =>
		goto(address(change), { replace: true, reset: false });

	beforeNavigate(({ to }) => {
		// Only through a category: the tab of the list has no filter.
		if (to?.url.pathname !== resolve('transactions')) return;
		if (!to.url.searchParams.has('primary')) return;
		reportMemory.leaving = true;
		reportMemory.opened = opened;
	});
</script>

<svelte:head><title>{t.nav.reports} · {t.appName}</title></svelte:head>

<div class="flex min-h-12 items-center justify-between">
	<h1>{t.nav.reports}</h1>
	{#if codes.length > 1}
		<CurrencyPill
			label={t.home.currency}
			{codes}
			value={currency}
			onchange={(code: string) => choose({ currency: code === codes[0] ? undefined : code })}
		/>
	{/if}
</div>

<Segmented
	name="report-type"
	label={t.form.type}
	options={types.map((value) => ({ value, label: t.setup.types[value] }))}
	value={type}
	onchange={(value: TransactionType) =>
		choose({ type: value, category: undefined, compared: undefined })}
/>
<Segmented
	name="report-view"
	label={t.reports.view}
	options={views.map((value) => ({ value, label: t.reports.views[value] }))}
	value={view}
	onchange={(value: ReportChoice['view']) => choose({ view: value })}
/>
{#if view === 'year'}
	<YearField bind:year={() => year, (value: number) => void choose({ year: value })} />
{/if}

{#await data.report}
	<div role="status" aria-label={t.common.loading} class="flex flex-col gap-3">
		<Skeleton class="h-80 rounded-box" />
		<Skeleton class="h-64 rounded-box" />
	</div>
{:then { summary, years, ratesValid }}
	{#if years}
		<Report
			{summary}
			{years}
			{ratesValid}
			{choice}
			{currency}
			onchoose={choose}
			onopenyear={(value: number) => goto(address({ view: 'year', year: value, month: undefined }))}
			bind:opened
		/>
	{:else}
		<div class="animate-fade surface">
			<StateMessage
				icon={ChartColumn}
				title={t.home.emptyTitle}
				text={view === 'years' ? t.reports.never[type] : t.reports.empty[type](String(year))}
			/>
		</div>
	{/if}
{:catch error}
	<div class="surface">
		<ErrorState message={errorMessage(error)} onretry={() => invalidate('app:transactions')} />
	</div>
{/await}
