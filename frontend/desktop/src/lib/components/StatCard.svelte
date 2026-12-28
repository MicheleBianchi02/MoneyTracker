<!-- Income or expenses of a month, compared with the same days of the month before. -->
<script lang="ts">
	import type { Month } from '@moneytracker/core';
	import ArrowDownRight from '@lucide/svelte/icons/arrow-down-right';
	import ArrowUpRight from '@lucide/svelte/icons/arrow-up-right';
	import { t } from '#lib/i18n/index.ts';
	import Amount from './Amount.svelte';
	import Sparkline from './Sparkline.svelte';

	type Props = {
		title: string;
		/** Positive for income, negative for expenses. */
		value: number;
		currency: string;
		/** Where the title leads. Already resolved. */
		href: string;
		/** Both amounts of the days that are compared, and the name of the days before. */
		compared: { now: number; before: number; period: string };
		months: Month[];
		trend: number[];
	};

	let { title, value, currency, href, compared, months, trend }: Props = $props();

	let change = $derived(compared.now - compared.before);
</script>

<section class="relative flex lift flex-col surface p-5">
	<h2 class="text-caption text-muted">
		<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- the caller resolves it -->
		<a {href} class="rounded-field after:absolute after:inset-0 after:rounded-box">{title}</a>
	</h2>
	<p class="text-2xl leading-tight font-bold break-words"><Amount {value} {currency} /></p>
	<p class="mt-1 flex flex-wrap items-center gap-x-1 text-caption text-muted">
		{#if compared.before === 0}
			{t.dashboard.nothingBefore(compared.period)}
		{:else if Math.abs(change) < 0.005}
			{t.dashboard.same(compared.period)}
		{:else}
			{const Icon = $derived(change > 0 ? ArrowUpRight : ArrowDownRight)}
			<Icon size="0.9375rem" aria-hidden="true" />
			<span class="font-medium text-base-content">
				<Amount value={change} {currency} tone="plain" />
			</span>
			{t.dashboard.than(compared.period)}
		{/if}
	</p>
	<!-- Above the link, so that pointing at the line works. -->
	<div class="relative z-1 mt-auto pt-4 text-primary">
		<Sparkline name={title} {months} values={trend} {currency} />
	</div>
</section>
