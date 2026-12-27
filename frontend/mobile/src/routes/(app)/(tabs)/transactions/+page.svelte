<!-- Phase 6 adds search and filters. -->
<script lang="ts">
	import { errorMessage } from '@moneytracker/core';
	import ReceiptText from '@lucide/svelte/icons/receipt-text';
	import { goto, invalidate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import Button from '#lib/components/Button.svelte';
	import ErrorState from '#lib/components/ErrorState.svelte';
	import Skeleton from '#lib/components/Skeleton.svelte';
	import StateMessage from '#lib/components/StateMessage.svelte';
	import TransactionList from '#lib/components/TransactionList.svelte';
	import { t } from '#lib/i18n/index.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head><title>{t.transactions.title} · {t.appName}</title></svelte:head>

<h1 class="py-2">{t.transactions.title}</h1>

{#await data.first}
	<div role="status" aria-label={t.common.loading} class="flex flex-col gap-3">
		<Skeleton class="h-16 rounded-box" />
		<Skeleton class="h-48 rounded-box" />
		<Skeleton class="h-32 rounded-box" />
	</div>
{:then first}
	{#if first.rows.length > 0}
		<TransactionList {first} pageSize={data.pageSize} />
	{:else}
		<div class="surface">
			<StateMessage
				icon={ReceiptText}
				title={t.transactions.emptyTitle}
				text={t.transactions.empty}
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
