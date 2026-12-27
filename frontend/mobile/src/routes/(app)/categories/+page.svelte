<script lang="ts">
	import {
		errorMessage,
		type PrimaryCategory,
		type SecondaryCategory,
		type TransactionType
	} from '@moneytracker/core';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Plus from '@lucide/svelte/icons/plus';
	import { goto, invalidate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import BottomSheet from '#lib/components/BottomSheet.svelte';
	import Button from '#lib/components/Button.svelte';
	import CategoryBadge from '#lib/components/CategoryBadge.svelte';
	import CategoryForm from '#lib/components/CategoryForm.svelte';
	import ErrorState from '#lib/components/ErrorState.svelte';
	import FormScreen from '#lib/components/FormScreen.svelte';
	import Segmented from '#lib/components/Segmented.svelte';
	import Skeleton from '#lib/components/Skeleton.svelte';
	import YearField from '#lib/components/YearField.svelte';
	import YearSetup from '#lib/components/YearSetup.svelte';
	import type { CategoryTarget } from '#lib/category-target.ts';
	import { t } from '#lib/i18n/index.ts';
	import { createLeave } from '#lib/leave.ts';
	import { closeSheet, openSheet } from '#lib/sheet.ts';
	import { toast } from '#lib/toast.svelte.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const leave = createLeave('settings');
	const types: TransactionType[] = ['expense', 'income'];
	let type = $state<TransactionType>('expense');
	/** Names of the open ones: they stay open when the list is loaded again. */
	let opened = $state<string[]>([]);
	let target = $state.raw<CategoryTarget>();

	const refresh = () => invalidate('app:categories');

	/** The year is part of the address, so a reload keeps it. */
	const showYear = (year: number) =>
		goto(resolve(`/(app)/categories?year=${year}`), { replace: true, reset: false });

	const names = (list: SecondaryCategory[], without?: SecondaryCategory) =>
		list.filter((item) => item !== without).map(({ name }) => name);

	function edit(next: CategoryTarget) {
		target = next;
		return openSheet('category');
	}

	const toggle = (name: string) =>
		(opened = opened.includes(name) ? opened.filter((other) => other !== name) : [...opened, name]);

	async function done(name: string | null) {
		const { category, parent } = target ?? {};
		if (category && !parent && name !== null && opened.includes(category.name)) {
			opened = [...opened, name];
		}
		toast.show(name === null ? t.common.deleted : t.common.saved);
		await closeSheet();
		await refresh();
	}

	let sheetTitle = $derived.by(() => {
		if (!target) return '';
		if (target.category) return target.parent ? t.categories.editSub : t.categories.edit;
		return target.parent ? t.categories.addSubTo(target.parent) : t.categories.addTo[target.type];
	});
</script>

<svelte:head><title>{t.categories.title} · {t.appName}</title></svelte:head>

{#snippet editButton(name: string, onclick: () => unknown)}
	<button
		type="button"
		aria-label={t.categories.editName(name)}
		class="grid size-[48px] shrink-0 place-items-center rounded-field text-muted"
		{onclick}
	>
		<Pencil size={18} aria-hidden="true" />
	</button>
{/snippet}

{#snippet label(name: string)}
	<!-- With a very large text size, the name moves below the badge. -->
	<span class="flex min-w-0 flex-1 flex-wrap items-center gap-x-3">
		<CategoryBadge {name} />
		<span class="min-w-0 flex-1 basis-20 font-medium break-words">{name}</span>
	</span>
{/snippet}

{#snippet primaryRow(category: PrimaryCategory, list: PrimaryCategory[])}
	<div class="flex items-center pr-2">
		{#if type === 'expense'}
			<button
				type="button"
				aria-expanded={opened.includes(category.name)}
				class="flex min-h-14 min-w-0 flex-1 flex-wrap items-center gap-x-3 rounded-box py-2 pl-4 text-left"
				onclick={() => toggle(category.name)}
			>
				{@render label(category.name)}
				<ChevronDown
					size={18}
					class={[
						'shrink-0 text-muted transition-transform',
						opened.includes(category.name) && 'rotate-180'
					]}
					aria-hidden="true"
				/>
			</button>
		{:else}
			<div class="flex min-h-14 min-w-0 flex-1 items-center gap-2 py-2 pl-4">
				{@render label(category.name)}
			</div>
		{/if}
		{@render editButton(category.name, () =>
			edit({
				type,
				category,
				hasChildren: category.secondaries.length > 0,
				siblings: names(list, category)
			})
		)}
	</div>
	{#if type === 'expense' && opened.includes(category.name)}
		<ul
			class="animate-fade pr-2 pb-2 pl-[68px]"
			aria-label={t.setup.subcategoriesOf(category.name)}
		>
			{#each category.secondaries as secondary (secondary.id)}
				<li class="flex items-center">
					<span class="min-w-0 flex-1 break-words">{secondary.name}</span>
					{@render editButton(secondary.name, () =>
						edit({
							type,
							parent: category.name,
							category: secondary,
							siblings: names(category.secondaries, secondary)
						})
					)}
				</li>
			{/each}
			<li>
				<button
					type="button"
					class="flex min-h-12 items-center gap-2 rounded-field text-left font-medium text-primary"
					onclick={() =>
						edit({ type, parent: category.name, siblings: names(category.secondaries) })}
				>
					<Plus size={18} class="shrink-0" aria-hidden="true" />
					{t.categories.addSub}
				</button>
			</li>
		</ul>
	{/if}
{/snippet}

<FormScreen title={t.categories.title} onclose={leave}>
	<YearField bind:year={() => data.year, showYear} />

	{#await data.groups}
		<div role="status" aria-label={t.common.loading}><Skeleton class="h-64 rounded-box" /></div>
	{:then groups}
		{#if groups.expense.length + groups.income.length === 0}
			<section class="surface p-4">
				{#key data.year}<YearSetup year={data.year} onsaved={refresh} />{/key}
			</section>
		{:else}
			<Segmented
				name="category-type"
				label={t.form.type}
				options={types.map((value) => ({ value, label: t.setup.types[value] }))}
				value={type}
				onchange={(choice: TransactionType) => (type = choice)}
			/>
			{#if groups[type].length > 0}
				<ul class="animate-fade divide-y divide-base-300 surface">
					{#each groups[type] as category (category.id)}
						<li>{@render primaryRow(category, groups[type])}</li>
					{/each}
				</ul>
			{:else}
				<p class="surface p-6 text-center text-muted">{t.categories.none[type]}</p>
			{/if}
			<p class="px-1 text-caption text-muted">{t.categories.yearNote(data.year)}</p>
			<div
				class="sticky bottom-0 -mx-4 mt-auto bg-base-200 p-4 pb-[calc(env(safe-area-inset-bottom)+1rem)]"
			>
				<Button onclick={() => edit({ type, siblings: names(groups[type]) })}>
					{t.categories.add}
				</Button>
			</div>
		{/if}
	{:catch error}
		<div class="surface"><ErrorState message={errorMessage(error)} onretry={refresh} /></div>
	{/await}
</FormScreen>

<BottomSheet
	open={page.state.sheet === 'category' && !!target}
	title={sheetTitle}
	onclose={closeSheet}
>
	{#if page.state.sheet === 'category' && target}
		<CategoryForm year={data.year} {target} ondone={done} />
	{/if}
</BottomSheet>
