<script lang="ts">
	import {
		errorMessage,
		listFilterQuery,
		monthKey,
		type ListFilter,
		type Month
	} from '@moneytracker/core';
	import CalendarOff from '@lucide/svelte/icons/calendar-off';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import { goto, invalidate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import Amount from '#lib/components/Amount.svelte';
	import Button from '#lib/components/Button.svelte';
	import ErrorState from '#lib/components/ErrorState.svelte';
	import MonthSwitcher from '#lib/components/MonthSwitcher.svelte';
	import RateWarning from '#lib/components/RateWarning.svelte';
	import ShareBar from '#lib/components/ShareBar.svelte';
	import Skeleton from '#lib/components/Skeleton.svelte';
	import SpendingChart from '#lib/components/SpendingChart.svelte';
	import StateMessage from '#lib/components/StateMessage.svelte';
	import TransactionAmount from '#lib/components/TransactionAmount.svelte';
	import TransactionLink from '#lib/components/TransactionLink.svelte';
	import TransactionRow from '#lib/components/TransactionRow.svelte';
	import { formatDay, formatMonth, t } from '#lib/i18n/index.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let { month, codes, currency, chosenCurrency } = $derived(data);

	/** Month and currency are part of the address, so coming back to Home keeps them. */
	function homeAddress({ year, month: number }: Month, code: string | undefined) {
		const query = `month=${monthKey(year, number)}`;
		const currencyQuery = code && code !== codes[0] ? `&currency=${code}` : '';
		return resolve(`/(app)/(tabs)?${query}${currencyQuery}`);
	}

	/** The transactions of this month, or some of them. */
	function listAddress(filter: Partial<ListFilter> = {}) {
		const query = listFilterQuery({
			period: { kind: 'month', ...month },
			search: '',
			currency: chosenCurrency,
			...filter
		});
		return resolve(`/(app)/(tabs)/transactions?${query}`);
	}
</script>

<svelte:head><title>{t.nav.home} · {t.appName}</title></svelte:head>

<MonthSwitcher value={month} address={(other: Month) => homeAddress(other, chosenCurrency)} />

{#await data.needsCategories then needed}
	{#if needed}
		<section class="flex animate-fade flex-col gap-3 surface p-4">
			<div>
				<h2 class="font-semibold">{t.setup.emptyYear(month.year)}</h2>
				<p class="text-muted">{t.setup.homeText}</p>
			</div>
			<Button onclick={() => goto(resolve(`/(app)/categories?year=${month.year}`))}>
				{t.setup.homeAction}
			</Button>
		</section>
	{/if}
{/await}

{#await data.overview}
	<div role="status" aria-label={t.common.loading} class="flex flex-col gap-3">
		<Skeleton class="h-44 rounded-box" />
		<Skeleton class="h-64 rounded-box" />
	</div>
{:then { income, expense, ratesValid, amounts, recent, topExpenses, categories, spending }}
	<section class="animate-fade rounded-box p-5 hero-gradient shadow-card">
		<div class="flex items-start justify-between">
			<h2 class="text-caption">{t.home.balance}</h2>
			{#if codes.length > 1}
				<!-- Taller than it looks, to be easy to tap. -->
				<div class="relative -mt-3 -mr-2 grid h-12 items-center">
					<select
						aria-label={t.home.currency}
						class="peer absolute inset-0 cursor-pointer opacity-0"
						value={currency}
						onchange={({ currentTarget }) =>
							goto(homeAddress(month, currentTarget.value), { replace: true, reset: false })}
					>
						{#each codes as code (code)}<option>{code}</option>{/each}
					</select>
					<span
						class="pointer-events-none flex items-center gap-1 rounded-full bg-white/15 py-1 pr-2 pl-3 text-caption font-semibold peer-focus-visible:outline-2 peer-focus-visible:outline-white"
						aria-hidden="true"
					>
						{currency}
						<ChevronDown size={16} />
					</span>
				</div>
			{/if}
		</div>
		<!-- 10vw: millions fit on one line, also on a small phone or with large text. -->
		<p class="text-[min(2.25rem,10vw)] leading-tight font-bold break-words">
			<Amount value={income - expense} {currency} tone="plain" />
		</p>
		<dl class="mt-5 flex flex-wrap gap-3">
			<div class="flex-1">
				<dt class="text-caption">{t.home.income}</dt>
				<dd class="font-semibold"><Amount value={income} tone="plain" /></dd>
			</div>
			<div class="flex-1">
				<dt class="text-caption">{t.home.expenses}</dt>
				<dd class="font-semibold"><Amount value={-expense} tone="plain" /></dd>
			</div>
		</dl>
	</section>

	{#if !ratesValid}<RateWarning />{/if}

	{#if topExpenses.length > 0}
		<section class="animate-fade surface p-4">
			<h2 class="mb-2 font-semibold">{t.home.spending}</h2>
			<!-- Created again for another month, so it starts from its last day. -->
			{#key spending}<SpendingChart {month} {currency} {...spending} />{/key}
		</section>
	{/if}

	{#if recent.length > 0}
		<section class="animate-fade surface">
			<div class="flex items-center justify-between pl-4">
				<h2 class="font-semibold">{t.home.recent}</h2>
				<a
					href={listAddress()}
					class="flex h-12 items-center rounded-box px-4 font-medium text-primary"
				>
					{t.home.seeAll}
				</a>
			</div>
			<ul class="divide-y divide-base-300">
				{#each recent as transaction (transaction.id)}
					<li><TransactionRow {transaction} shown={amounts.get(transaction.id)} showDate /></li>
				{/each}
			</ul>
		</section>

		{#if topExpenses.length > 0}
			<section class="animate-fade surface p-4 pb-2">
				<h2 class="mb-1 font-semibold">{t.home.topExpenses}</h2>
				<ul>
					{#each topExpenses as { transaction, value } (transaction.id)}
						<li>
							<TransactionLink {transaction} class="block rounded-field py-2">
								<ShareBar
									title={transaction.name || transaction.primary}
									detail="{transaction.primary} · {formatDay(transaction.tr_date)}"
									fraction={value / topExpenses[0].value}
								>
									{#snippet amount()}
										<TransactionAmount {transaction} shown={{ value, currency }} tone="unsigned" />
									{/snippet}
								</ShareBar>
							</TransactionLink>
						</li>
					{/each}
				</ul>
			</section>

			<section class="animate-fade surface p-4 pb-2">
				<h2 class="mb-1 font-semibold">{t.home.byCategory}</h2>
				<ul>
					{#each categories as { name, total } (name)}
						<li>
							<a
								href={listAddress({ type: 'expense', primary: name })}
								class="block rounded-field py-2"
							>
								<ShareBar category={name} title={name} fraction={total / categories[0].total}>
									{#snippet amount()}
										<span class="font-semibold">
											<Amount value={total} {currency} tone="unsigned" />
										</span>
									{/snippet}
								</ShareBar>
							</a>
						</li>
					{/each}
				</ul>
			</section>
		{/if}
	{:else}
		<div class="animate-fade surface">
			<StateMessage
				icon={CalendarOff}
				title={t.home.emptyTitle}
				text={t.home.empty(formatMonth(month.year, month.month))}
			>
				{#snippet action()}
					<Button onclick={() => goto(resolve('transactions/new'))}>{t.transactions.add}</Button>
				{/snippet}
			</StateMessage>
		</div>
	{/if}
{:catch error}
	<div class="surface">
		<ErrorState message={errorMessage(error)} onretry={() => invalidate('app:transactions')} />
	</div>
{/await}
