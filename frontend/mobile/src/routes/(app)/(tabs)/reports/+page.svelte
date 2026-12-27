<script lang="ts">
	import {
		categoryTotals,
		errorMessage,
		listFilterQuery,
		monthKey,
		type PrimaryTotal,
		type TransactionType
	} from '@moneytracker/core';
	import ChartColumn from '@lucide/svelte/icons/chart-column';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { beforeNavigate, goto, invalidate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import Amount from '#lib/components/Amount.svelte';
	import BarChart from '#lib/components/BarChart.svelte';
	import CurrencyPill from '#lib/components/CurrencyPill.svelte';
	import ErrorState from '#lib/components/ErrorState.svelte';
	import RateWarning from '#lib/components/RateWarning.svelte';
	import Segmented from '#lib/components/Segmented.svelte';
	import ShareBar from '#lib/components/ShareBar.svelte';
	import Skeleton from '#lib/components/Skeleton.svelte';
	import StateMessage from '#lib/components/StateMessage.svelte';
	import YearField from '#lib/components/YearField.svelte';
	import { formatMonth, formatShare, t } from '#lib/i18n/index.ts';
	import { reportMemory } from '#lib/report-memory.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let { year, type, codes, currency, chosenCurrency } = $derived(data);
	let month = $derived.by(() => {
		const number = Number(page.url.searchParams.get('month'));
		return Number.isInteger(number) && number >= 1 && number <= 12 ? number : undefined;
	});
	let period = $derived(month ? formatMonth(year, month) : String(year));

	const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
	const monthOf = (inYear: number, number: number | undefined) =>
		number === undefined ? undefined : monthKey(inYear, number);
	const types: TransactionType[] = ['expense', 'income'];
	/** Names of the open ones. */
	let opened = $state(reportMemory.opened);
	reportMemory.opened = [];

	type Choice = {
		year: number;
		type: TransactionType;
		month: number | undefined;
		currency: string | undefined;
	};

	/** Everything chosen is part of the address, so a reload or coming back keeps it. */
	function choose(change: Partial<Choice>) {
		const next: Choice = { year, type, month, currency: chosenCurrency, ...change };
		const query = [
			`year=${next.year}`,
			next.type === 'income' && 'type=income',
			next.month && `month=${next.month}`,
			next.currency && next.currency !== codes[0] && `currency=${next.currency}`
		];
		return goto(resolve(`/(app)/(tabs)/reports?${query.filter(Boolean).join('&')}`), {
			replace: true,
			reset: false
		});
	}

	/** The transactions behind an amount. */
	function listAddress(primary: string, secondary?: string) {
		const query = listFilterQuery({
			period: month ? { kind: 'month', year, month } : { kind: 'year', year },
			type,
			primary,
			secondary,
			search: '',
			currency: chosenCurrency
		});
		return resolve(`/(app)/(tabs)/transactions?${query}`);
	}

	const toggle = (name: string) =>
		(opened = opened.includes(name) ? opened.filter((other) => other !== name) : [...opened, name]);

	beforeNavigate(({ to }) => {
		// Only through a category: the tab of the list has no filter.
		if (!to?.url.searchParams.has('primary')) return;
		reportMemory.leaving = true;
		reportMemory.opened = opened;
	});
</script>

<svelte:head><title>{t.nav.reports} · {t.appName}</title></svelte:head>

{#snippet amountOf(value: number)}
	<span class="font-semibold"><Amount {value} {currency} tone="unsigned" /></span>
{/snippet}

{#snippet categoryRow({ name, total, share, secondaries }: PrimaryTotal)}
	{#snippet bar()}
		<span class="min-w-0 flex-1">
			<ShareBar category={name} title={name} detail={formatShare(share)} fraction={share}>
				{#snippet amount()}{@render amountOf(total)}{/snippet}
			</ShareBar>
		</span>
	{/snippet}
	{#if secondaries.some((secondary) => secondary.name !== null)}
		<button
			type="button"
			aria-expanded={opened.includes(name)}
			class="flex w-full items-center gap-2 rounded-field py-2 text-left"
			onclick={() => toggle(name)}
		>
			{@render bar()}
			<ChevronDown
				size={18}
				class={['shrink-0 text-muted transition-transform', opened.includes(name) && 'rotate-180']}
				aria-hidden="true"
			/>
		</button>
		{#if opened.includes(name)}
			<ul class="animate-fade pb-2 pl-[52px]" aria-label={t.setup.subcategoriesOf(name)}>
				{#each secondaries as secondary (secondary.name)}
					<li>
						{#if secondary.name === null}
							<!-- Not a link: the list has no filter for these. -->
							<div class="py-1 pr-[26px]">
								<ShareBar
									title={t.reports.noSubcategory}
									detail={formatShare(secondary.share)}
									fraction={secondary.share}
								>
									{#snippet amount()}{@render amountOf(secondary.total)}{/snippet}
								</ShareBar>
							</div>
						{:else}
							<a
								href={listAddress(name, secondary.name)}
								class="flex items-center gap-2 rounded-field py-1"
							>
								<span class="min-w-0 flex-1">
									<ShareBar
										title={secondary.name}
										detail={formatShare(secondary.share)}
										fraction={secondary.share}
									>
										{#snippet amount()}{@render amountOf(secondary.total)}{/snippet}
									</ShareBar>
								</span>
								<ChevronRight size={18} class="shrink-0 text-muted" aria-hidden="true" />
							</a>
						{/if}
					</li>
				{/each}
				<li>
					<a
						href={listAddress(name)}
						class="flex min-h-12 items-center rounded-field font-medium text-primary"
					>
						{t.reports.seeTransactions}
					</a>
				</li>
			</ul>
		{/if}
	{:else}
		<a href={listAddress(name)} class="flex items-center gap-2 rounded-field py-2">
			{@render bar()}
			<ChevronRight size={18} class="shrink-0 text-muted" aria-hidden="true" />
		</a>
	{/if}
{/snippet}

<div class="flex min-h-12 items-center justify-between">
	<h1>{t.nav.reports}</h1>
	{#if codes.length > 1}
		<CurrencyPill
			label={t.home.currency}
			{codes}
			value={currency}
			onchange={(code: string) => choose({ currency: code })}
		/>
	{/if}
</div>

<YearField bind:year={() => year, (choice: number) => void choose({ year: choice })} />
<Segmented
	name="report-type"
	label={t.form.type}
	options={types.map((value) => ({ value, label: t.setup.types[value] }))}
	value={type}
	onchange={(choice: TransactionType) => choose({ type: choice })}
/>

{#await data.report}
	<div role="status" aria-label={t.common.loading} class="flex flex-col gap-3">
		<Skeleton class="h-80 rounded-box" />
		<Skeleton class="h-64 rounded-box" />
	</div>
{:then { summary, months, ratesValid }}
	{#if Object.keys(summary).length === 0}
		<div class="animate-fade surface">
			<StateMessage
				icon={ChartColumn}
				title={t.home.emptyTitle}
				text={t.reports.empty[type](String(year))}
			/>
		</div>
	{:else}
		{#if !ratesValid}<RateWarning />{/if}
		<section class="animate-fade surface p-4 pb-2">
			<div aria-live="polite">
				<h2 class="text-caption text-muted">{t.reports.total[type](period)}</h2>
				<p class="text-[min(1.75rem,9vw)] leading-tight font-bold break-words">
					<Amount
						value={month ? (months[month - 1] ?? 0) : sum(months)}
						{currency}
						tone="unsigned"
					/>
				</p>
			</div>
			<div class="mt-5">
				<BarChart
					title={t.reports.total[type](String(year))}
					values={months}
					{currency}
					selected={month}
					onselect={(choice: number | undefined) => choose({ month: choice })}
				/>
			</div>
			<div class="flex min-h-12 items-center">
				{#if month}
					<button
						type="button"
						class="min-h-12 rounded-field text-left font-medium text-primary"
						onclick={() => choose({ month: undefined })}
					>
						{t.reports.wholeYear(year)}
					</button>
				{:else}
					<p class="text-caption text-muted">{t.reports.monthHint}</p>
				{/if}
			</div>
		</section>

		<section class="animate-fade surface p-4 pb-2">
			<h2 class="mb-1 font-semibold">{t.home.byCategory}</h2>
			<ul>
				{#each categoryTotals(summary, monthOf(year, month)) as category (category.name)}
					<li>{@render categoryRow(category)}</li>
				{:else}
					<li class="py-3 text-muted">{t.reports.empty[type](period)}</li>
				{/each}
			</ul>
		</section>
	{/if}
{:catch error}
	<div class="surface">
		<ErrorState message={errorMessage(error)} onretry={() => invalidate('app:transactions')} />
	</div>
{/await}
