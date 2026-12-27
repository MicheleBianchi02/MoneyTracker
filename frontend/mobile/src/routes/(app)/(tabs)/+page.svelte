<!-- Phase 4 adds the month switcher, top expenses and recent transactions. -->
<script lang="ts">
	import { errorMessage } from '@moneytracker/core';
	import { invalidate } from '$app/navigation';
	import Amount from '#lib/components/Amount.svelte';
	import ErrorState from '#lib/components/ErrorState.svelte';
	import Skeleton from '#lib/components/Skeleton.svelte';
	import { locale, t } from '#lib/i18n/index.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let currency = $derived(data.settings.default_currency.value);
	let title = $derived(
		new Date(data.year, data.month - 1).toLocaleDateString(locale, {
			month: 'long',
			year: 'numeric'
		})
	);
</script>

<svelte:head><title>{t.nav.home} · {t.appName}</title></svelte:head>

<h1 class="py-2 text-center">{title}</h1>

{#await data.balance}
	<div role="status" aria-label={t.common.loading}>
		<Skeleton class="h-44 rounded-box" />
	</div>
{:then { tot_income, tot_expense }}
	<section class="animate-fade rounded-box p-5 hero-gradient shadow-card">
		<h2 class="text-caption">{t.home.balance}</h2>
		<p class="text-4xl font-bold break-words">
			<Amount value={tot_income - tot_expense} {currency} tone="plain" />
		</p>
		<dl class="mt-5 grid grid-cols-2 gap-3">
			<div>
				<dt class="text-caption">{t.home.income}</dt>
				<dd class="font-semibold"><Amount value={tot_income} tone="plain" /></dd>
			</div>
			<div>
				<dt class="text-caption">{t.home.expenses}</dt>
				<dd class="font-semibold"><Amount value={-tot_expense} tone="plain" /></dd>
			</div>
		</dl>
	</section>
{:catch error}
	<div class="surface">
		<ErrorState message={errorMessage(error)} onretry={() => invalidate('app:transactions')} />
	</div>
{/await}
