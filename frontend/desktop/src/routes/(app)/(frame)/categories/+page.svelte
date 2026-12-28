<!-- The categories of a year: expenses and income side by side, changed where they stand. -->
<script lang="ts">
	import type { PrimaryCategory, SecondaryCategory, TransactionType } from '@moneytracker/core';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Plus from '@lucide/svelte/icons/plus';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import { goto, invalidate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { api } from '#lib/api.ts';
	import { categoryChanges } from '#lib/category-changes.svelte.ts';
	import { Choice } from '#lib/choice.svelte.ts';
	import Button from '#lib/components/Button.svelte';
	import CategoryBadge from '#lib/components/CategoryBadge.svelte';
	import ConfirmDialog from '#lib/components/ConfirmDialog.svelte';
	import ErrorState from '#lib/components/ErrorState.svelte';
	import IconButton from '#lib/components/IconButton.svelte';
	import InlineName from '#lib/components/InlineName.svelte';
	import Skeleton from '#lib/components/Skeleton.svelte';
	import YearField from '#lib/components/YearField.svelte';
	import YearSetup from '#lib/components/YearSetup.svelte';
	import { errorText } from '#lib/errors.ts';
	import { t } from '#lib/i18n/index.ts';
	import { Latest } from '#lib/latest.svelte.ts';
	import { toast } from '#lib/toast.svelte.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const types: TransactionType[] = ['expense', 'income'];
	const list = new Latest(() => data.list);
	/** The year is part of the address, so a reload keeps it. */
	const choice = new Choice<{ year: number }>(
		() => ({ year: data.year }),
		({ year }, replace) =>
			goto(resolve(`/(app)/(frame)/categories?year=${year}`), { replace, reset: false })
	);

	/**
	 * The one name being typed: "rename 12" for a category, "add expense" for a new category
	 * or "add 12" for a new subcategory of it.
	 */
	let typing = $state<string>();
	let deleting = $state.raw<SecondaryCategory>();
	let working = $state(false);
	let failure = $state('');

	async function refresh() {
		categoryChanges.count++;
		await invalidate('app:categories');
	}

	const names = (items: SecondaryCategory[], without?: SecondaryCategory) =>
		items.filter((item) => item !== without).map(({ name }) => name);

	async function add(type: TransactionType, name: string, parent?: string) {
		const [primary, secondary] = parent === undefined ? [name, null] : [parent, name];
		await api.addCategories([{ year: data.year, category_type: type, primary, secondary }]);
		toast.show(t.common.saved);
		await refresh();
	}

	async function rename({ id }: SecondaryCategory, name: string) {
		await api.renameCategory(id, name);
		toast.show(t.common.saved);
		await refresh();
	}

	async function remove() {
		if (!deleting || working) return;
		working = true;
		failure = '';
		try {
			await api.deleteCategory(deleting.id);
			deleting = undefined;
			toast.show(t.common.deleted);
			await refresh();
		} catch (error) {
			failure = errorText(error, 'deleteCategory');
		} finally {
			working = false;
		}
	}
</script>

<svelte:head><title>{t.categories.title} · {t.appName}</title></svelte:head>

{#snippet actions(item: SecondaryCategory, hasChildren: boolean)}
	<IconButton
		icon={Pencil}
		label={t.categories.rename(item.name)}
		onclick={() => (typing = `rename ${item.id}`)}
	/>
	<IconButton
		icon={Trash2}
		danger
		label={t.categories.delete(item.name)}
		title={hasChildren ? t.categories.deleteChildrenFirst : t.categories.delete(item.name)}
		disabled={hasChildren}
		onclick={() => (deleting = item)}
	/>
{/snippet}

{#snippet renaming(item: SecondaryCategory, siblings: SecondaryCategory[])}
	<InlineName
		label={t.categories.newName}
		name={item.name}
		hint={t.categories.renameHint}
		siblings={names(siblings, item)}
		onsave={(name: string) => rename(item, name)}
		onclose={() => (typing = undefined)}
	/>
{/snippet}

{#snippet categoryItem(
	type: TransactionType,
	category: PrimaryCategory,
	siblings: PrimaryCategory[]
)}
	<div class="flex min-h-9 items-center gap-3">
		<CategoryBadge name={category.name} />
		{#if typing === `rename ${category.id}`}
			{@render renaming(category, siblings)}
		{:else}
			<h3 class="min-w-0 flex-1 font-medium break-words">{category.name}</h3>
			<div class="flex shrink-0">
				{#if type === 'expense'}
					<IconButton
						icon={Plus}
						label={t.categories.addSubOf(category.name)}
						onclick={() => (typing = `add ${category.id}`)}
					/>
				{/if}
				{@render actions(category, category.secondaries.length > 0)}
			</div>
		{/if}
	</div>
	{#if category.secondaries.length > 0 || typing === `add ${category.id}`}
		<ul
			class="ml-4 border-l border-base-300 pl-7"
			aria-label={t.setup.subcategoriesOf(category.name)}
		>
			{#each category.secondaries as secondary (secondary.id)}
				<li class="flex min-h-8 items-center">
					{#if typing === `rename ${secondary.id}`}
						{@render renaming(secondary, category.secondaries)}
					{:else}
						<span class="min-w-0 flex-1 break-words">{secondary.name}</span>
						{@render actions(secondary, false)}
					{/if}
				</li>
			{/each}
			{#if typing === `add ${category.id}`}
				<li>
					<InlineName
						label={t.categories.addSubTo(category.name)}
						siblings={names(category.secondaries)}
						onsave={(name: string) => add(type, name, category.name)}
						onclose={() => (typing = undefined)}
					/>
				</li>
			{/if}
		</ul>
	{/if}
{/snippet}

<header class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 pt-4 pb-4">
	<div>
		<h1>{t.categories.title}</h1>
		<p class="text-muted">{t.categories.yearNote(choice.value.year)}</p>
	</div>
	<YearField
		bind:year={
			() => choice.value.year,
			(year: number) => {
				typing = undefined;
				void choice.change({ year });
			}
		}
	/>
</header>

<div class={['@container transition-opacity', list.pending && list.value && 'opacity-60']}>
	{#if list.error}
		<div class="surface"><ErrorState message={errorText(list.error)} onretry={refresh} /></div>
	{:else if !list.value}
		<div role="status" aria-label={t.common.loading} class="grid gap-4 @2xl:grid-cols-2">
			<Skeleton class="h-80 rounded-box" />
			<Skeleton class="h-40 rounded-box" />
		</div>
	{:else if list.value.groups.expense.length + list.value.groups.income.length === 0}
		<section class="mx-auto max-w-lg surface p-5">
			{#key list.value.year}<YearSetup year={list.value.year} onsaved={refresh} />{/key}
		</section>
	{:else}
		{const groups = $derived(list.value.groups)}
		<div class="grid items-start gap-4 @2xl:grid-cols-2">
			{#each types as type (type)}
				<section class="surface p-5" aria-label={t.setup.types[type]}>
					<header class="mb-3 flex items-center justify-between gap-3">
						<div>
							<h2 class="text-base font-semibold">{t.setup.types[type]}</h2>
							<p class="text-caption text-muted">{t.categories.count(groups[type].length)}</p>
						</div>
						<Button variant="secondary" onclick={() => (typing = `add ${type}`)}>
							<Plus size="1rem" aria-hidden="true" />
							{t.categories.add}
						</Button>
					</header>
					{#if typing === `add ${type}`}
						<InlineName
							label={t.categories.addTo[type]}
							siblings={names(groups[type])}
							onsave={(name: string) => add(type, name)}
							onclose={() => (typing = undefined)}
						/>
					{/if}
					<ul class="flex flex-col gap-2">
						{#each groups[type] as category (category.id)}
							<li>{@render categoryItem(type, category, groups[type])}</li>
						{:else}
							<li class="text-muted">{t.categories.none[type]}</li>
						{/each}
					</ul>
				</section>
			{/each}
		</div>
	{/if}
</div>

<ConfirmDialog
	open={!!deleting}
	title={t.categories.deleteTitle}
	text={deleting ? t.categories.deleteText(deleting.name) : ''}
	confirmLabel={t.common.delete}
	{failure}
	loading={working}
	onconfirm={remove}
	oncancel={() => {
		failure = '';
		deleting = undefined;
	}}
/>
