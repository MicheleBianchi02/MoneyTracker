<!--
	The table of the terminal app: categories and subcategories by month or year. Its
	headers sort it, and its amounts lead to their transactions.
-->
<script lang="ts">
	import {
		averageOf,
		pivotTotals,
		sortPivot,
		type PivotOrder,
		type PivotRow
	} from '@moneytracker/core';
	import ArrowDown from '@lucide/svelte/icons/arrow-down';
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import type { ChartColumn } from '#lib/chart.ts';
	import { t } from '#lib/i18n/index.ts';
	import { tableChoices } from '#lib/table-choices.svelte.ts';
	import Amount from './Amount.svelte';

	type Props = {
		title: string;
		columns: ChartColumn[];
		rows: PivotRow[];
		/** Of all the columns, e.g. "2026". */
		period: string;
		/** How many columns count for the average, and why. */
		averaged: number;
		averageNote: string;
		/** Where the transactions behind an amount are. Without a column: all of them. */
		address: (primary: string, secondary: string | undefined, column?: number) => string;
		/** One more row below the total. */
		extra?: { name: string; values: number[] };
		isHighlighted?: (name: string) => boolean;
		onhighlight?: (name: string | undefined) => void;
	};

	let {
		title,
		columns,
		rows,
		period,
		averaged,
		averageNote,
		address,
		extra,
		isHighlighted,
		onhighlight
	}: Props = $props();

	const id = $props.id();
	const SHADE = 24; // percent of the highest cell of a row

	let order = $state.raw<PivotOrder>({ column: 'name', descending: false });
	/** Again on the same column: the other way round. Amounts start with the highest. */
	function sort(column: PivotOrder['column']) {
		const descending = order.column === column ? !order.descending : column !== 'name';
		order = { column, descending };
	}

	let shown = $derived(
		sortPivot(
			tableChoices.hideEmpty ? rows.filter(({ total }) => total !== 0) : rows,
			order,
			averaged
		)
	);
	let totals = $derived(pivotTotals(rows, columns.length));
	const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

	let divided = $derived(rows.filter(({ secondaries }) => secondaries.length > 0));
	let allOpen = $derived(
		divided.length > 0 && divided.every(({ name }) => tableChoices.opened.includes(name ?? ''))
	);
	const isOpen = (row: PivotRow) =>
		row.secondaries.length > 0 && tableChoices.opened.includes(row.name ?? '');

	function toggle(name: string) {
		const { opened } = tableChoices;
		tableChoices.opened = opened.includes(name)
			? opened.filter((other) => other !== name)
			: [...opened, name];
	}
	function toggleAll(open: boolean) {
		const names = divided.map(({ name }) => name ?? '');
		const others = tableChoices.opened.filter((name) => !names.includes(name));
		tableChoices.opened = open ? [...others, ...names] : others;
	}

	const FIRST = 'sticky left-0 z-1 bg-base-100 text-left';
	const LINK =
		'block rounded-sm px-2.5 py-1.5 hover:underline focus-visible:-outline-offset-2 text-right';
</script>

<!-- eslint-disable svelte/no-navigation-without-resolve -- the caller resolves them -->
{#snippet header(column: PivotOrder['column'], label: string, note?: string)}
	<th
		scope="col"
		class={[
			'sticky top-0 border-b border-base-300 bg-base-100 p-0',
			column === 'name' ? 'left-0 z-3' : 'z-2'
		]}
		aria-sort={order.column === column
			? order.descending
				? 'descending'
				: 'ascending'
			: undefined}
	>
		<button
			type="button"
			title={note ?? t.transactions.sortBy(label)}
			class={[
				'flex h-9 w-full items-center gap-0.5 px-2.5 font-medium hover:text-base-content focus-visible:-outline-offset-2',
				column !== 'name' && 'justify-end',
				order.column === column ? 'text-base-content' : 'text-muted'
			]}
			onclick={() => sort(column)}
		>
			{label}
			{#if order.column === column}
				{const Arrow = $derived(order.descending ? ArrowDown : ArrowUp)}
				<Arrow size="0.75rem" class="shrink-0" aria-hidden="true" />
			{/if}
		</button>
	</th>
{/snippet}

{#snippet cell(
	row: PivotRow,
	primary: string,
	isSecondary: boolean,
	value: number,
	column?: number
)}
	{const highest = $derived(Math.max(...row.values))}
	<td
		class="p-0"
		style:background={column !== undefined && value > 0
			? `color-mix(in oklab, var(--color-primary) ${((value / highest) * SHADE).toFixed(1)}%, transparent)`
			: undefined}
	>
		{#if value === 0}
			<span class="block px-2.5 py-1.5 text-right text-muted">0</span>
		{:else if isSecondary && row.name === null}
			<!-- Not a link: the list has no filter for these. -->
			<span class="block px-2.5 py-1.5 text-right"><Amount {value} tone="unsigned" /></span>
		{:else}
			<a
				href={address(primary, isSecondary ? (row.name ?? undefined) : undefined, column)}
				title={t.reports.seeTransactions(
					row.name ?? '',
					column === undefined ? period : (columns[column]?.name ?? '')
				)}
				class={LINK}
			>
				<Amount {value} tone="unsigned" />
			</a>
		{/if}
	</td>
{/snippet}

{#snippet amounts(row: PivotRow, primary: string, isSecondary: boolean)}
	{#each columns as { key }, index (key)}
		{@render cell(row, primary, isSecondary, row.values[index] ?? 0, index)}
	{/each}
	{@render cell(row, primary, isSecondary, row.total)}
	<td class="px-2.5 py-1.5 text-right text-muted">
		<Amount value={averageOf(row.values, averaged)} tone="unsigned" />
	</td>
{/snippet}

{#snippet summary(name: string, values: number[], signed: boolean)}
	{const tone = $derived(signed ? 'plain' : 'unsigned')}
	<tr class="*:border-t *:border-base-300 *:bg-base-100 *:px-2.5 *:py-2">
		<th scope="row" class={[FIRST, 'font-semibold']}>{name}</th>
		{#each columns as { key }, index (key)}
			<td class="text-right"><Amount value={values[index] ?? 0} {tone} /></td>
		{/each}
		<td class="text-right"><Amount value={sum(values)} {tone} /></td>
		<td class="text-right"><Amount value={averageOf(values, averaged)} {tone} /></td>
	</tr>
{/snippet}

<section class="surface" aria-labelledby="{id}-title">
	<header class="flex flex-wrap items-center gap-x-5 gap-y-1 px-5 pt-4 pb-2">
		<h2 id="{id}-title" class="mr-auto font-semibold">{title}</h2>
		{#if divided.length > 0}
			<label class="flex min-h-8 cursor-pointer items-center gap-2">
				<input
					type="checkbox"
					class="toggle toggle-primary toggle-sm"
					checked={allOpen}
					onchange={({ currentTarget }) => toggleAll(currentTarget.checked)}
				/>
				{t.reports.showSubcategories}
			</label>
		{/if}
		<label class="flex min-h-8 cursor-pointer items-center gap-2">
			<input
				type="checkbox"
				class="toggle toggle-primary toggle-sm"
				bind:checked={tableChoices.hideEmpty}
			/>
			{t.reports.hideEmpty}
		</label>
	</header>
	<!-- Scrolls by itself, so that the headers, the names and the totals stay in view. -->
	<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
	<div
		class="max-h-[75vh] overflow-auto rounded-b-box focus-visible:-outline-offset-2"
		role="region"
		aria-labelledby="{id}-title"
		tabindex="0"
	>
		<table
			class="w-full border-separate border-spacing-0 text-caption whitespace-nowrap"
			aria-labelledby="{id}-title"
		>
			<thead>
				<tr>
					{@render header('name', t.reports.category)}
					{#each columns as { key, label }, index (key)}{@render header(index, label)}{/each}
					{@render header('total', t.reports.totalColumn)}
					{@render header('average', t.reports.average, averageNote)}
				</tr>
			</thead>
			{#each shown as row (row.name)}
				{const name = $derived(row.name ?? '')}
				<tbody
					class="group"
					onpointerenter={() => onhighlight?.(name)}
					onpointerleave={() => onhighlight?.(undefined)}
				>
					<tr
						class={[
							'font-medium *:border-t *:border-base-300 group-first-of-type:*:border-t-0 hover:text-primary',
							isHighlighted?.(name) && 'text-primary'
						]}
					>
						<th scope="row" class={[FIRST, 'p-0 font-medium']}>
							{#if row.secondaries.length > 0}
								<button
									type="button"
									aria-expanded={isOpen(row)}
									title={t.reports.open(name)}
									class="flex w-full items-center gap-1 py-1.5 pr-4 pl-2.5 text-left focus-visible:-outline-offset-2"
									onclick={() => toggle(name)}
								>
									<ChevronRight
										size="0.875rem"
										class={['shrink-0 transition-transform', isOpen(row) && 'rotate-90']}
										aria-hidden="true"
									/>
									<span class="max-w-44 truncate" title={name}>{name}</span>
								</button>
							{:else}
								<span class="block max-w-52 truncate py-1.5 pr-4 pl-7" title={name}>{name}</span>
							{/if}
						</th>
						{@render amounts(row, name, false)}
					</tr>
					{#if isOpen(row)}
						{#each row.secondaries as secondary (secondary.name)}
							<tr class="animate-fade hover:text-primary">
								<th scope="row" class={[FIRST, 'py-1.5 pr-4 pl-10 font-normal']}>
									<span class="block max-w-40 truncate" title={secondary.name}>
										{secondary.name ?? t.reports.noSubcategory}
									</span>
								</th>
								{@render amounts(secondary, name, true)}
							</tr>
						{/each}
					{/if}
				</tbody>
			{/each}
			<tfoot class="sticky bottom-0 z-2 font-semibold">
				{@render summary(t.reports.totalColumn, totals, false)}
				{#if extra}{@render summary(extra.name, extra.values, true)}{/if}
			</tfoot>
		</table>
	</div>
</section>
<!-- eslint-enable svelte/no-navigation-without-resolve -->
