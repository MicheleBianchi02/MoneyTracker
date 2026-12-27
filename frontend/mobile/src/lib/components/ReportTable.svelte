<!-- The categories of a report with their share. They lead to their transactions. -->
<script lang="ts">
	import type { PrimaryTotal } from '@moneytracker/core';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { formatShare, t } from '#lib/i18n/index.ts';
	import Amount from './Amount.svelte';
	import ShareBar from './ShareBar.svelte';

	type Props = {
		categories: PrimaryTotal[];
		currency: string;
		/** What it says without categories. */
		empty: string;
		/** Where the transactions behind an amount are. */
		address: (primary: string, secondary?: string) => string;
		/** Names of the open ones. */
		opened: string[];
	};

	let { categories, currency, empty, address, opened = $bindable() }: Props = $props();

	const toggle = (name: string) =>
		(opened = opened.includes(name) ? opened.filter((other) => other !== name) : [...opened, name]);
</script>

<!-- eslint-disable svelte/no-navigation-without-resolve -- the caller resolves them -->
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
								href={address(name, secondary.name)}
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
						href={address(name)}
						class="flex min-h-12 items-center rounded-field font-medium text-primary"
					>
						{t.reports.seeTransactions}
					</a>
				</li>
			</ul>
		{/if}
	{:else}
		<a href={address(name)} class="flex items-center gap-2 rounded-field py-2">
			{@render bar()}
			<ChevronRight size={18} class="shrink-0 text-muted" aria-hidden="true" />
		</a>
	{/if}
{/snippet}

<!-- eslint-enable svelte/no-navigation-without-resolve -->

<section class="animate-fade surface p-4 pb-2">
	<h2 class="mb-1 font-semibold">{t.home.byCategory}</h2>
	<ul>
		{#each categories as category (category.name)}
			<li>{@render categoryRow(category)}</li>
		{:else}
			<li class="py-3 text-muted">{empty}</li>
		{/each}
	</ul>
</section>
