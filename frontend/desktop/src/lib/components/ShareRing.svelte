<!--
	The share of each category as a ring, with its subcategories around it. The list below
	has the same buttons for the keyboard, and says which colour is which.
-->
<script lang="ts" module>
	import type { ReportCategory, SecondaryTotal } from '@moneytracker/core';

	export type RingPart = {
		key: string;
		name: string;
		color: string;
		total: number;
		share: number;
		/** Empty if it has none, or if it stands for several categories. */
		secondaries: SecondaryTotal[];
		/** What a press chooses. Left out if it stands for several categories. */
		category?: ReportCategory;
	};
</script>

<script lang="ts">
	import { isSameCategory } from '@moneytracker/core';
	import { formatCategory, formatShare, t } from '#lib/i18n/index.ts';
	import Amount from './Amount.svelte';

	type Props = {
		parts: RingPart[];
		currency: string;
		/** Says what the ring shows. */
		label: string;
		chosen: ReportCategory | undefined;
		onchoose: (category: ReportCategory | undefined) => unknown;
		highlighted?: string;
		onhighlight: (key: string | undefined) => void;
	};

	let { parts, currency, label, chosen, onchoose, highlighted, onhighlight }: Props = $props();

	const GAP = 0.5; // percent of the ring
	const INNER = { r: 58, width: 24 };
	const OUTER = { r: 79, width: 13 };

	type Arc = {
		id: string;
		key: string;
		name: string;
		color: string;
		opacity: number;
		total: number;
		share: number;
		start: number;
		category?: ReportCategory;
	};

	let inner = $derived.by(() => {
		let start = 0;
		return parts.map((part): Arc => {
			const arc = { ...part, id: part.key, opacity: 1, start };
			start += part.share;
			return arc;
		});
	});
	let outer = $derived(
		inner.flatMap((part, index) => {
			let start = part.start;
			return (parts[index]?.secondaries ?? []).map(({ name, total, share }, position): Arc => {
				const category = { primary: part.key, secondary: name };
				const arc = {
					id: `${part.key}/${name ?? ''}`,
					key: part.key,
					name: formatCategory(category),
					color: part.color,
					opacity: position % 2 ? 0.45 : 0.7, // so that neighbours differ
					total,
					share,
					start,
					category
				};
				start += share;
				return arc;
			});
		})
	);

	let pointed = $state.raw<Arc>();
	let total = $derived(parts.reduce((sum, part) => sum + part.total, 0));
	let chosenArc = $derived(
		chosen &&
			[...inner, ...outer].find((arc) => arc.category && isSameCategory(arc.category, chosen))
	);
	/** In the middle: what is pointed at, or chosen, or everything. */
	let shown = $derived(
		pointed ?? inner.find(({ key }) => key === highlighted) ?? chosenArc ?? undefined
	);

	const isFaded = (arc: Arc) => {
		if (highlighted !== undefined) return arc.key !== highlighted;
		return chosen !== undefined && arc.key !== chosen.primary;
	};
	const choose = (category: ReportCategory | undefined) =>
		category && onchoose(chosen && isSameCategory(chosen, category) ? undefined : category);

	function point(arc: Arc | undefined) {
		pointed = arc;
		onhighlight(arc?.key);
	}
</script>

{#snippet ring(arcs: Arc[], { r, width }: { r: number; width: number })}
	{#each arcs as arc (arc.id)}
		<circle
			cx="90"
			cy="90"
			{r}
			pathLength="100"
			stroke-width={width}
			stroke={arc.color}
			stroke-dasharray="{Math.max(arc.share * 100 - GAP, 0.15)} 100"
			stroke-dashoffset={-arc.start * 100}
			pointer-events="stroke"
			role="presentation"
			class={['transition-opacity', arc.category && 'cursor-pointer']}
			opacity={arc.opacity * (isFaded(arc) ? 0.25 : 1)}
			onpointerenter={() => point(arc)}
			onpointerleave={() => point(undefined)}
			onclick={() => choose(arc.category)}
		/>
	{/each}
{/snippet}

<div class="relative mx-auto aspect-square w-full max-w-60 animate-fade">
	<svg viewBox="0 0 180 180" class="size-full -rotate-90" fill="none" role="img" aria-label={label}>
		{@render ring(inner, INNER)}
		{@render ring(outer, OUTER)}
	</svg>
	<div
		class="pointer-events-none absolute inset-0 grid place-content-center justify-items-center px-[27%] text-center"
		aria-hidden="true"
	>
		{#if shown}
			<span class="line-clamp-2 text-tiny text-muted">{shown.name}</span>
			<span class="font-semibold"><Amount value={shown.total} {currency} tone="unsigned" /></span>
			<span class="text-caption text-muted">{formatShare(shown.share)}</span>
		{:else}
			<span class="text-tiny text-muted">{t.reports.totalColumn}</span>
			<span class="font-semibold"><Amount value={total} {currency} tone="unsigned" /></span>
		{/if}
	</div>
</div>

<ul class="-mx-2 mt-4">
	{#each inner as arc (arc.id)}
		<li
			class={['transition-opacity', isFaded(arc) && 'opacity-50']}
			onpointerenter={() => onhighlight(arc.key)}
			onpointerleave={() => onhighlight(undefined)}
		>
			<svelte:element
				this={arc.category ? 'button' : 'div'}
				{...arc.category
					? {
							type: 'button',
							'aria-pressed': chosen !== undefined && isSameCategory(chosen, arc.category),
							title: t.reports.showOnly(arc.name),
							onclick: () => choose(arc.category)
						}
					: {}}
				class={[
					'flex min-h-8 w-full items-center gap-2 rounded-field px-2 text-left',
					arc.category &&
						'transition-colors hover:bg-primary/5 aria-pressed:bg-primary/10 aria-pressed:font-semibold'
				]}
			>
				<span class="size-3 shrink-0 rounded-[3px]" style:background={arc.color} aria-hidden="true"
				></span>
				<span class="min-w-0 flex-1 truncate">{arc.name}</span>
				<Amount value={arc.total} {currency} tone="unsigned" />
				<span class="w-9 shrink-0 text-right text-caption text-muted tabular-nums">
					{formatShare(arc.share)}
				</span>
			</svelte:element>
		</li>
	{/each}
</ul>
