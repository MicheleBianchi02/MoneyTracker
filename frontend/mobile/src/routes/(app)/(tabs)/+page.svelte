<script lang="ts">
	import { errorMessage } from '@moneytracker/core';
	import CalendarOff from '@lucide/svelte/icons/calendar-off';
	import { goto, invalidate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import Amount from '#lib/components/Amount.svelte';
	import Button from '#lib/components/Button.svelte';
	import ErrorState from '#lib/components/ErrorState.svelte';
	import MonthSwitcher from '#lib/components/MonthSwitcher.svelte';
	import RateWarning from '#lib/components/RateWarning.svelte';
	import ShareBar from '#lib/components/ShareBar.svelte';
	import Skeleton from '#lib/components/Skeleton.svelte';
	import StateMessage from '#lib/components/StateMessage.svelte';
	import TransactionRow from '#lib/components/TransactionRow.svelte';
	import { formatMonth, t } from '#lib/i18n/index.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let { month, currency } = $derived(data);
</script>

<svelte:head><title>{t.nav.home} · {t.appName}</title></svelte:head>

<MonthSwitcher value={month} />

{#await data.overview}
	<div role="status" aria-label={t.common.loading} class="flex flex-col gap-3">
		<Skeleton class="h-44 rounded-box" />
		<Skeleton class="h-64 rounded-box" />
	</div>
{:then { income, expense, ratesValid, topExpenses, recent }}
	<section class="animate-fade rounded-box p-5 hero-gradient shadow-card">
		<h2 class="text-caption">{t.home.balance}</h2>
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
			<h2 class="mb-3 font-semibold">{t.home.topExpenses}</h2>
			<ul class="flex flex-col gap-4">
				{#each topExpenses as { name, total } (name)}
					<li>
						<ShareBar {name} {total} {currency} fraction={total / topExpenses[0].total} />
					</li>
				{/each}
			</ul>
		</section>
	{/if}

	{#if recent.length > 0}
		<section class="animate-fade surface">
			<div class="flex items-center justify-between pl-4">
				<h2 class="font-semibold">{t.home.recent}</h2>
				<a
					href={resolve('transactions')}
					class="flex h-12 items-center rounded-box px-4 font-medium text-primary"
				>
					{t.home.seeAll}
				</a>
			</div>
			<ul class="divide-y divide-base-300">
				{#each recent as transaction (transaction.id)}
					<li><TransactionRow {transaction} showDate /></li>
				{/each}
			</ul>
		</section>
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
