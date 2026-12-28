<!-- Charts and tables of a report. All of them are calculated from the same answer. -->
<script lang="ts">
	import {
		averagedMonths,
		categoryTotals,
		chartGroups,
		dailyTotals,
		listFilterQuery,
		monthKey,
		monthlyTotals,
		pivotRows,
		reportCategories,
		yearlyTotals,
		yearRange,
		type ListFilter,
		type ReportCategory,
		type Summary,
		type TransactionType
	} from '@moneytracker/core';
	import { invalidate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { amountText } from '#lib/amount-text.ts';
	import { api } from '#lib/api.ts';
	import {
		CHART_COLORS,
		chartColor,
		FIRST_COLOR,
		OTHER,
		SECOND_COLOR,
		type ChartColumn,
		type ChartSeries
	} from '#lib/chart.ts';
	import { errorText } from '#lib/errors.ts';
	import { formatCategory, formatMonth, monthName, t } from '#lib/i18n/index.ts';
	import { Latest } from '#lib/latest.svelte.ts';
	import type { ReportChoice } from '#lib/report-address.ts';
	import type { ReportData } from '#lib/report-data.ts';
	import Amount from './Amount.svelte';
	import BarChart from './BarChart.svelte';
	import Button from './Button.svelte';
	import ErrorState from './ErrorState.svelte';
	import PivotTable from './PivotTable.svelte';
	import RateWarning from './RateWarning.svelte';
	import ReportCategorySelect from './ReportCategorySelect.svelte';
	import ShareRing, { type RingPart } from './ShareRing.svelte';
	import Skeleton from './Skeleton.svelte';
	import YearCalendar from './YearCalendar.svelte';
	import YearLines from './YearLines.svelte';

	type Props = {
		report: ReportData;
		years: { first: number; last: number };
		choice: Pick<ReportChoice, 'month' | 'category' | 'compared'>;
		/** Only if it isn't the main one. */
		chosenCurrency: string | undefined;
		onchoose: (change: Partial<ReportChoice>) => unknown;
		/** Opens a year as a new step, so that Back returns to all of them. */
		onopenyear: (year: number) => unknown;
	};

	let { report, years, choice, chosenCurrency, onchoose, onopenyear }: Props = $props();

	const today = new Date();
	const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

	let { type, year, currency, parts } = $derived(report);
	let byMonth = $derived(report.view === 'months');
	/** Only a report with months can be limited to one. */
	let month = $derived(byMonth ? choice.month : undefined);
	/** The answer, unless there are two of them. */
	let single = $derived(type === 'both' ? undefined : parts[0]);
	let category = $derived(single && choice.category);
	let compared = $derived(category && !byMonth ? choice.compared : undefined);

	let columns = $derived.by((): ChartColumn[] => {
		if (byMonth) {
			return Array.from({ length: 12 }, (_, index) => ({
				key: monthKey(year, index + 1),
				name: formatMonth(year, index + 1),
				label: monthName(index + 1, 'short')
			}));
		}
		return Array.from({ length: years.last - years.first + 1 }, (_, index) => {
			const name = String(years.first + index);
			return { key: name, name, label: name };
		});
	});
	let wholePeriod = $derived(byMonth ? String(year) : t.reports.years(years.first, years.last));
	let period = $derived(month ? formatMonth(year, month) : wholePeriod);

	const valuesOf = (summary: Summary, shown?: ReportCategory) =>
		byMonth
			? monthlyTotals(summary, year, shown)
			: yearlyTotals(summary, years.first, years.last, shown);
	/** The part of some values that the chosen month leaves. */
	const chosenTotal = (values: number[]) => (month ? (values[month - 1] ?? 0) : sum(values));

	// Each category keeps its colour in every chart, whatever month is chosen.
	let groups = $derived(single && chartGroups(single.summary, CHART_COLORS));
	const groupOf = (name: string) => (groups?.others.includes(name) ? OTHER : name);
	const colorOf = (name: string) => {
		const index = groups?.names.indexOf(name) ?? -1;
		return chartColor(index < 0 ? undefined : index);
	};

	let series = $derived.by((): ChartSeries[] => {
		if (!single || !groups) {
			return parts.map((part) => ({
				key: part.type,
				name: t.reports.types[part.type],
				color: part.type === 'income' ? FIRST_COLOR : SECOND_COLOR,
				values: valuesOf(part.summary)
			}));
		}
		const { summary } = single;
		if (category) {
			const pair = compared ? [category, compared] : [category];
			return pair.map((shown, index) => ({
				key: `${index}`,
				name: formatCategory(shown),
				color: compared ? [FIRST_COLOR, SECOND_COLOR][index] : colorOf(shown.primary),
				values: valuesOf(summary, shown)
			}));
		}
		const named = groups.names.map((name) => ({
			key: name,
			name,
			color: colorOf(name),
			values: valuesOf(summary, { primary: name })
		}));
		if (groups.others.length === 0) return named;
		const others = groups.others.map((primary) => valuesOf(summary, { primary }));
		const values = columns.map((_, index) => sum(others.map((item) => item[index] ?? 0)));
		return [...named, { key: OTHER, name: t.reports.other, color: chartColor(undefined), values }];
	});

	let left = $derived.by(() => {
		if (type !== 'both') return undefined;
		const [income, expense] = ['income', 'expense'].map((key) =>
			series.find((item) => item.key === key)
		);
		const values = columns.map(
			(_, index) => (income?.values[index] ?? 0) - (expense?.values[index] ?? 0)
		);
		return { name: t.reports.left, values };
	});

	let ringParts = $derived.by((): RingPart[] => {
		if (!single || !groups) return [];
		const only = month ? monthKey(year, month) : undefined;
		const totals = categoryTotals(single.summary, only ? { from: only, to: only } : {});
		const named = groups.names.flatMap((name) => {
			const found = totals.find((item) => item.name === name);
			if (!found) return [];
			const divided = found.secondaries.some((item) => item.name !== null);
			return [
				{
					...found,
					key: name,
					color: colorOf(name),
					category: { primary: name },
					secondaries: divided ? found.secondaries : []
				}
			];
		});
		const others = totals.filter(({ name }) => groups.others.includes(name));
		if (others.length === 0) return named;
		return [
			...named,
			{
				key: OTHER,
				name: t.reports.other,
				color: chartColor(undefined),
				total: sum(others.map(({ total }) => total)),
				share: sum(others.map(({ share }) => share)),
				secondaries: []
			}
		];
	});

	/** The category under the pointer, in any chart or in the table. */
	let highlighted = $state<string>();
	const highlight = (key: string | undefined) => (highlighted = key);

	function select(index: number) {
		if (!byMonth) return onopenyear(years.first + index);
		return onchoose({ month: month === index + 1 ? undefined : index + 1 });
	}

	/** The transactions behind an amount. */
	function listAddress(
		listType: TransactionType,
		listPeriod: ListFilter['period'],
		primary?: string,
		secondary?: string
	) {
		const query = listFilterQuery({
			period: listPeriod,
			type: listType,
			primary,
			secondary,
			search: '',
			currency: chosenCurrency
		});
		return resolve(`/(app)/(frame)/transactions?${query}`);
	}
	function columnPeriod(column: number | undefined): ListFilter['period'] {
		if (byMonth) {
			return column === undefined
				? { kind: 'year', year }
				: { kind: 'month', year, month: column + 1 };
		}
		return column === undefined
			? {
					kind: 'custom',
					begin: yearRange(years.first).begin,
					end: yearRange(years.last).end
				}
			: { kind: 'year', year: years.first + column };
	}

	// Asked separately, so it never delays the rest.
	const calendar = new Latest(async () => {
		if (!byMonth || !single) return undefined;
		const { values } = await api.listConvertedValues(currency, {
			...yearRange(year),
			type: single.type,
			primary: category?.primary,
			secondary: category?.secondary ?? undefined
		});
		return { year, days: dailyTotals(values, single.type) };
	});

	let averaged = $derived(byMonth ? averagedMonths(year, today) : columns.length);
	let averageNote = $derived.by(() => {
		if (!byMonth) return t.reports.averageNote.years;
		return averaged < 12 ? t.reports.averageNote.current : t.reports.averageNote.months;
	});
	let tables = $derived(
		parts.map((part) => ({
			type: part.type,
			rows: pivotRows(
				part.summary,
				columns.map(({ key }) => key),
				part.known
			)
		}))
	);

	/** The month before the chosen one, for the text under the total. */
	let change = $derived.by(() => {
		if (!month || month === 1 || compared) return undefined;
		const values =
			left?.values ?? columns.map((_, index) => sum(series.map((s) => s.values[index])));
		const difference = (values[month - 1] ?? 0) - (values[month - 2] ?? 0);
		if (Math.abs(difference) < 0.005) return undefined;
		const { more, less } = t.reports.change;
		return (difference > 0 ? more : less)(
			amountText(difference, currency),
			formatMonth(year, month - 1)
		);
	});
</script>

{#snippet legend()}
	<!-- Also says which colour is which. -->
	<dl class="mt-1 flex flex-wrap gap-x-8 gap-y-1">
		{#each series as { key, name, color, values } (key)}
			<div>
				<dt class="flex items-center gap-2 text-caption text-muted">
					<span class="size-2.5 rounded-[3px]" style:background={color} aria-hidden="true"></span>
					{name}
				</dt>
				<dd class="text-base font-semibold">
					<Amount value={chosenTotal(values)} {currency} tone="unsigned" />
				</dd>
			</div>
		{/each}
	</dl>
{/snippet}

<div class="@container flex flex-col gap-4">
	{#if !report.ratesValid}<RateWarning />{/if}

	<div class="grid items-stretch gap-4 @4xl:grid-cols-3">
		<section
			class={['flex min-w-0 flex-col surface p-5', single ? '@4xl:col-span-2' : '@4xl:col-span-3']}
		>
			<header class="mb-6 flex flex-wrap items-start justify-between gap-3">
				<div aria-live="polite">
					<h2 class="text-caption text-muted">
						{t.reports.total[type](period)}{category && !compared
							? ` · ${formatCategory(category)}`
							: ''}
					</h2>
					{#if compared}
						{@render legend()}
					{:else}
						<p class="text-2xl leading-tight font-bold">
							{#if left}
								<Amount value={chosenTotal(left.values)} {currency} />
							{:else}
								<Amount
									value={sum(series.map(({ values }) => chosenTotal(values)))}
									{currency}
									tone="unsigned"
								/>
							{/if}
						</p>
						{#if change}<p class="text-caption text-muted">{change}</p>{/if}
						{#if left}{@render legend()}{/if}
					{/if}
				</div>
				{#if single}
					<div class="flex flex-wrap justify-end gap-2">
						<ReportCategorySelect
							label={t.reports.category}
							none={t.reports.allCategories}
							categories={reportCategories(single.summary, category)}
							value={category}
							onchange={(value: ReportCategory | undefined) =>
								onchoose({ category: value, compared: undefined })}
						/>
						{#if category && !byMonth}
							<ReportCategorySelect
								label={t.reports.compareWith}
								none="{t.reports.compareWith}…"
								categories={reportCategories(single.summary, compared)}
								value={compared}
								onchange={(value: ReportCategory | undefined) => onchoose({ compared: value })}
							/>
						{/if}
					</div>
				{/if}
			</header>
			<BarChart
				action={byMonth ? t.reports.chooseMonth : t.reports.openYear}
				{columns}
				{series}
				stacked={!!single && !compared}
				line={left}
				{currency}
				chosen={byMonth ? (month ? month - 1 : null) : undefined}
				onselect={select}
				highlighted={single && !category ? highlighted : undefined}
				onhighlight={single && !category ? highlight : undefined}
			/>
			<div
				class="mt-3 flex min-h-9 flex-wrap items-center gap-2 text-caption text-muted empty:hidden"
			>
				{#if month}
					<Button variant="ghost" onclick={() => onchoose({ month: undefined })}>
						{t.reports.wholeYear(year)}
					</Button>
				{:else if single || !byMonth}
					{byMonth ? t.reports.monthHint : t.reports.yearHint}
				{/if}
				{#if category}
					<Button
						variant="ghost"
						onclick={() => onchoose({ category: undefined, compared: undefined })}
					>
						{t.reports.showAll}
					</Button>
				{/if}
				{#if !byMonth && years.last === today.getFullYear()}
					{t.reports.notOver(years.last)}
				{/if}
			</div>
		</section>

		{#if single}
			<section class="min-w-0 surface p-5">
				<h2 class="mb-3 font-semibold">{t.reports.sharesOf(period)}</h2>
				{#if ringParts.length > 0}
					<ShareRing
						parts={ringParts}
						{currency}
						label={t.reports.sharesOf(period)}
						chosen={category}
						onchoose={(value: ReportCategory | undefined) =>
							onchoose({ category: value, compared: undefined })}
						{highlighted}
						onhighlight={highlight}
					/>
				{:else}
					<p class="text-muted">{t.reports.empty[type](period)}</p>
				{/if}
			</section>
		{/if}
	</div>

	{#if single && byMonth}
		{const title = $derived(
			t.reports.calendar[single.type] +
				(category ? ` · ${category.secondary ?? category.primary}` : '')
		)}
		<section
			class={['surface p-5 transition-opacity', calendar.pending && 'opacity-60']}
			aria-busy={calendar.pending}
		>
			<h2 class="mb-4 font-semibold">{title}</h2>
			{#if calendar.error}
				<ErrorState
					message={errorText(calendar.error)}
					onretry={() => invalidate('app:transactions')}
				/>
			{:else if calendar.value}
				<YearCalendar
					{title}
					year={calendar.value.year}
					days={calendar.value.days}
					{currency}
					{month}
					address={(date: string) =>
						listAddress(single.type, { kind: 'custom', begin: date, end: date }, category?.primary)}
				/>
			{:else}
				<Skeleton class="h-40 rounded-field" />
			{/if}
		</section>
	{:else if single && years.first < years.last}
		<section class="surface p-5">
			<h2 class="mb-3 font-semibold">
				{t.reports.lines[single.type]}{category ? ` · ${formatCategory(category)}` : ''}
			</h2>
			<YearLines
				years={columns.map((_, index) => ({
					year: years.first + index,
					values: monthlyTotals(single.summary, years.first + index, category)
				}))}
				{currency}
			/>
		</section>
	{/if}

	{#each tables as { type: tableType, rows }, index (tableType)}
		<PivotTable
			title="{t.reports.tables[tableType]}, {wholePeriod} ({currency})"
			{columns}
			{rows}
			period={wholePeriod}
			{averaged}
			{averageNote}
			address={(primary: string, secondary: string | undefined, column?: number) =>
				listAddress(tableType, columnPeriod(column), primary, secondary)}
			extra={left && index === tables.length - 1 ? left : undefined}
			isHighlighted={single
				? (name: string) => highlighted !== undefined && groupOf(name) === highlighted
				: undefined}
			onhighlight={single
				? (name: string | undefined) => highlight(name === undefined ? undefined : groupOf(name))
				: undefined}
		/>
	{/each}
</div>
