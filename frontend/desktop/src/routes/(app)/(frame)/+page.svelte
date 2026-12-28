<script lang="ts">
	import { listFilterQuery, monthKey, type ListFilter, type Month } from '@moneytracker/core';
	import CalendarOff from '@lucide/svelte/icons/calendar-off';
	import { goto, invalidate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { Choice } from '#lib/choice.svelte.ts';
	import Amount from '#lib/components/Amount.svelte';
	import Button from '#lib/components/Button.svelte';
	import CurrencySelect from '#lib/components/CurrencySelect.svelte';
	import ErrorState from '#lib/components/ErrorState.svelte';
	import MonthSwitcher from '#lib/components/MonthSwitcher.svelte';
	import RateWarning from '#lib/components/RateWarning.svelte';
	import ShareBar from '#lib/components/ShareBar.svelte';
	import Skeleton from '#lib/components/Skeleton.svelte';
	import Sparkline from '#lib/components/Sparkline.svelte';
	import SpendingChart from '#lib/components/SpendingChart.svelte';
	import StatCard from '#lib/components/StatCard.svelte';
	import StateMessage from '#lib/components/StateMessage.svelte';
	import TransactionAmount from '#lib/components/TransactionAmount.svelte';
	import TransactionRow from '#lib/components/TransactionRow.svelte';
	import { editor } from '#lib/editor.svelte.ts';
	import { errorText } from '#lib/errors.ts';
	import { formatDay, formatMonth, formatShare, monthName, t } from '#lib/i18n/index.ts';
	import { Latest } from '#lib/latest.svelte.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const overview = new Latest(() => data.overview);

	/** Month and currency are part of the address, so coming back here keeps them. */
	const choice = new Choice<{ month: Month; currency: string }>(
		() => ({ month: data.month, currency: data.currency }),
		({ month, currency }, replace) => {
			const query = [`month=${monthKey(month.year, month.month)}`];
			if (currency !== data.codes[0]) query.push(`currency=${currency}`);
			return goto(resolve(`/(app)/(frame)?${query.join('&')}`), { replace, reset: false });
		}
	);

	/** The transactions of the month on screen, or some of them. */
	function listAddress(month: Month, filter: Partial<ListFilter> = {}) {
		const query = listFilterQuery({
			period: { kind: 'month', ...month },
			search: '',
			currency: data.chosen,
			...filter
		});
		return resolve(`/(app)/(frame)/transactions?${query}`);
	}

	const LINK = 'rounded-field px-2 py-1 font-medium text-primary hover:bg-primary/8';
</script>

<svelte:head><title>{t.nav.dashboard} · {t.appName}</title></svelte:head>

<header class="-ml-1.5 flex flex-wrap items-center justify-between gap-2 pt-4 pb-3">
	<MonthSwitcher
		value={choice.value.month}
		onchange={(month: Month) => void choice.change({ month })}
	/>
	<CurrencySelect
		label={t.dashboard.currency}
		codes={data.codes}
		value={choice.value.currency}
		onchange={(currency: string) => void choice.change({ currency })}
	/>
</header>

{#await data.needsCategories then needed}
	{#if needed}
		<section class="mb-4 flex animate-fade flex-wrap items-center gap-4 surface p-5">
			<div class="min-w-60 flex-1">
				<h2 class="font-semibold">{t.setup.emptyYear(data.month.year)}</h2>
				<p class="text-muted">{t.setup.homeText}</p>
			</div>
			<Button onclick={() => goto(resolve(`/(app)/(frame)/categories?year=${data.month.year}`))}>
				{t.setup.homeAction}
			</Button>
		</section>
	{/if}
{/await}

<!-- The columns depend on the room that the side panel leaves. -->
<div
	class={['@container transition-opacity', overview.pending && overview.value && 'opacity-60']}
	aria-busy={overview.pending}
>
	{#if overview.error}
		<div class="surface">
			<ErrorState
				message={errorText(overview.error)}
				onretry={() => invalidate('app:transactions')}
			/>
		</div>
	{:else if !overview.value}
		<div role="status" aria-label={t.common.loading} class="grid gap-4 @3xl:grid-cols-3">
			{#each { length: 3 }, index (index)}<Skeleton class="h-40 rounded-box" />{/each}
			<Skeleton class="h-96 rounded-box @3xl:col-span-2" />
			<Skeleton class="h-96 rounded-box" />
		</div>
	{:else}
		{const shown = $derived(overview.value)}
		{const currency = $derived(shown.currency)}
		{const monthText = $derived(formatMonth(shown.month.year, shown.month.month))}
		{const before = $derived(
			(shown.comparedDay === null ? '' : `1–${shown.comparedDay} `) +
				monthName(shown.previousMonth.month, 'long')
		)}
		<div class="flex flex-col gap-4">
			{#if !shown.ratesValid}<RateWarning />{/if}
			<div class="grid gap-4 @xl:grid-cols-3">
				<section class="flex flex-col rounded-box p-5 hero-gradient shadow-card">
					<h2 class="text-caption">{t.dashboard.balance}</h2>
					<p class="text-3xl leading-tight font-bold break-words">
						<Amount value={shown.totals.income - shown.totals.expense} {currency} tone="plain" />
					</p>
					<div class="mt-auto pt-6">
						<Sparkline
							name={t.dashboard.balance}
							months={shown.months}
							values={shown.trends.income.map(
								(income, index) => income - (shown.trends.expense[index] ?? 0)
							)}
							{currency}
							tone="plain"
						/>
					</div>
				</section>
				<StatCard
					title={t.dashboard.income}
					value={shown.totals.income}
					{currency}
					href={listAddress(shown.month, { type: 'income' })}
					compared={{ ...shown.compared.income, period: before }}
					months={shown.months}
					trend={shown.trends.income}
				/>
				<StatCard
					title={t.dashboard.expenses}
					value={-shown.totals.expense}
					{currency}
					href={listAddress(shown.month, { type: 'expense' })}
					compared={{ ...shown.compared.expense, period: before }}
					months={shown.months}
					trend={shown.trends.expense}
				/>
			</div>

			{#if shown.recent.length === 0}
				<div class="surface">
					<StateMessage
						icon={CalendarOff}
						title={t.dashboard.emptyTitle}
						text={t.dashboard.empty(monthText)}
					>
						{#snippet action()}
							<Button onclick={() => editor.add()}>{t.transactions.add}</Button>
						{/snippet}
					</StateMessage>
				</div>
			{:else}
				<div class="grid items-stretch gap-4 @3xl:grid-cols-3">
					<section class="surface p-5 @3xl:col-span-2">
						<h2 class="mb-3 font-semibold">{t.dashboard.spending}</h2>
						<SpendingChart month={shown.month} {currency} {...shown.spending} />
					</section>
					<section class="surface p-5">
						<header class="-mt-1 -mr-2 mb-1 flex items-center justify-between">
							<h2 class="font-semibold">{t.dashboard.byCategory}</h2>
							<a href={resolve(`/(app)/(frame)/reports?year=${shown.month.year}`)} class={LINK}>
								{t.dashboard.seeReport}
							</a>
						</header>
						<ul class="-mx-2">
							{#each shown.categories as { name, total, share } (name)}
								<li>
									<a
										href={listAddress(shown.month, { type: 'expense', primary: name })}
										class="block rounded-field p-2 transition-colors hover:bg-primary/5"
									>
										<ShareBar
											category={name}
											title={name}
											fraction={total / (shown.categories[0]?.total ?? total)}
										>
											{#snippet amount()}
												<span class="font-semibold">
													<Amount value={total} {currency} tone="unsigned" />
												</span>
												<span class="inline-block w-9 text-caption text-muted tabular-nums">
													{formatShare(share)}
												</span>
											{/snippet}
										</ShareBar>
									</a>
								</li>
							{:else}
								<li class="p-2 text-muted">{t.dashboard.noExpenses(monthText)}</li>
							{/each}
						</ul>
					</section>
				</div>

				<div class="grid items-start gap-4 @3xl:grid-cols-3">
					<section class="surface @3xl:col-span-2">
						<header class="flex items-center justify-between pt-3 pr-3 pb-1 pl-5">
							<h2 class="font-semibold">{t.dashboard.recent}</h2>
							<a href={listAddress(shown.month)} class={LINK}>{t.dashboard.seeAll}</a>
						</header>
						<ul class="divide-y divide-base-300">
							{#each shown.recent as transaction (transaction.id)}
								<li>
									<TransactionRow
										{transaction}
										shown={shown.amounts.get(transaction.id)}
										detail={formatDay(transaction.tr_date)}
									/>
								</li>
							{/each}
						</ul>
					</section>
					{#if shown.biggest.length > 0}
						<section class="surface p-5">
							<h2 class="mb-1 font-semibold">{t.dashboard.biggest}</h2>
							<ul class="-mx-2">
								{#each shown.biggest as { transaction, value } (transaction.id)}
									<li>
										<button
											type="button"
											class="block w-full rounded-field p-2 text-left transition-colors hover:bg-primary/5"
											onclick={() => editor.edit(transaction)}
										>
											<ShareBar
												title={transaction.name || transaction.primary}
												detail="{transaction.primary} · {formatDay(transaction.tr_date)}"
												fraction={value / (shown.biggest[0]?.value ?? value)}
											>
												{#snippet amount()}
													<TransactionAmount
														{transaction}
														shown={{ value, currency }}
														tone="unsigned"
													/>
												{/snippet}
											</ShareBar>
										</button>
									</li>
								{/each}
							</ul>
						</section>
					{/if}
				</div>
			{/if}
		</div>
	{/if}
</div>
