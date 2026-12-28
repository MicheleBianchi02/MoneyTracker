<script lang="ts">
	import ChartColumn from '@lucide/svelte/icons/chart-column';
	import { goto, invalidate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { Choice } from '#lib/choice.svelte.ts';
	import CurrencySelect from '#lib/components/CurrencySelect.svelte';
	import ErrorState from '#lib/components/ErrorState.svelte';
	import Report from '#lib/components/Report.svelte';
	import Segmented from '#lib/components/Segmented.svelte';
	import Skeleton from '#lib/components/Skeleton.svelte';
	import StateMessage from '#lib/components/StateMessage.svelte';
	import YearField from '#lib/components/YearField.svelte';
	import { errorText } from '#lib/errors.ts';
	import { t } from '#lib/i18n/index.ts';
	import { Latest } from '#lib/latest.svelte.ts';
	import {
		parseReportFocus,
		reportQuery,
		type ReportChoice,
		type ReportType,
		type ReportView
	} from '#lib/report-address.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const report = new Latest(() => data.report);
	/** Everything chosen is part of the address, so a reload or coming back keeps it. */
	const choice = new Choice<ReportChoice>(
		() => ({
			...parseReportFocus(page.url.searchParams),
			type: data.type,
			view: data.view,
			year: data.year,
			currency: data.chosen
		}),
		(next, replace) =>
			goto(resolve(`/(app)/(frame)/reports?${reportQuery(next)}`), { replace, reset: false })
	);
	let { type, view, year } = $derived(choice.value);

	const types: ReportType[] = ['expense', 'income', 'both'];
	const views: ReportView[] = ['months', 'years'];
</script>

<svelte:head><title>{t.reports.title} · {t.appName}</title></svelte:head>

<header class="flex flex-wrap items-center gap-x-4 gap-y-2 pt-4 pb-4">
	<h1 class="mr-auto">{t.reports.title}</h1>
	<Segmented
		name="report-type"
		label={t.form.type}
		options={types.map((value) => ({ value, label: t.reports.types[value] }))}
		value={type}
		onchange={(chosen: ReportType) =>
			choice.change({ type: chosen, category: undefined, compared: undefined })}
	/>
	<Segmented
		name="report-view"
		label={t.reports.view}
		options={views.map((value) => ({ value, label: t.reports.views[value] }))}
		value={view}
		onchange={(chosen: ReportView) => choice.change({ view: chosen, month: undefined })}
	/>
	{#if view === 'months'}
		<YearField
			bind:year={
				() => year, (chosen: number) => void choice.change({ year: chosen, month: undefined })
			}
		/>
	{/if}
	<CurrencySelect
		label={t.dashboard.currency}
		codes={data.codes}
		value={choice.value.currency ?? data.codes[0] ?? data.currency}
		onchange={(code: string) =>
			choice.change({ currency: code === data.codes[0] ? undefined : code })}
	/>
</header>

<div
	class={['transition-opacity', report.pending && report.value && 'opacity-60']}
	aria-busy={report.pending}
>
	{#if report.error}
		<div class="surface">
			<ErrorState
				message={errorText(report.error)}
				onretry={() => invalidate('app:transactions')}
			/>
		</div>
	{:else if !report.value}
		<div
			role="status"
			aria-label={t.common.loading}
			class="grid gap-4 @min-[68.75rem]/frame:grid-cols-3"
		>
			<Skeleton class="h-96 rounded-box @min-[68.75rem]/frame:col-span-2" />
			<Skeleton class="h-96 rounded-box" />
			<Skeleton class="h-48 rounded-box @min-[68.75rem]/frame:col-span-3" />
		</div>
	{:else if report.value.years}
		<Report
			report={report.value}
			years={report.value.years}
			choice={choice.value}
			chosenCurrency={data.chosen}
			onchoose={(change: Partial<ReportChoice>) => choice.change(change)}
			onopenyear={(opened: number) =>
				choice.change(
					{ view: 'months', year: opened, month: undefined, compared: undefined },
					{ replace: false }
				)}
		/>
	{:else}
		<div class="surface">
			<StateMessage
				icon={ChartColumn}
				title={t.dashboard.emptyTitle}
				text={report.value.view === 'years'
					? t.reports.never
					: t.reports.empty[report.value.type](String(report.value.year))}
			/>
		</div>
	{/if}
</div>
