<!-- Adds, renames or deletes a category. Shown in a dialog. -->
<script lang="ts">
	import { categoryNameProblem } from '@moneytracker/core';
	import { untrack } from 'svelte';
	import { api } from '#lib/api.ts';
	import { errorText } from '#lib/errors.ts';
	import type { CategoryTarget } from '#lib/category-target.ts';
	import { t } from '#lib/i18n/index.ts';
	import Alert from './Alert.svelte';
	import Button from './Button.svelte';
	import TextField from './TextField.svelte';

	type Props = {
		year: number;
		target: CategoryTarget;
		/** After saving, with the new name, or after deleting, with null. */
		ondone: (name: string | null) => unknown;
	};

	let { year, target, ondone }: Props = $props();

	const { type, parent, category, hasChildren, siblings } = untrack(() => target);
	let name = $state(category?.name ?? '');
	let submitted = $state(false);
	let asking = $state(false);
	let working = $state(false);
	let failure = $state('');
	let problem = $derived(categoryNameProblem(name, siblings));

	async function run(action: () => Promise<void>, result: string | null) {
		if (working) return;
		working = true;
		failure = '';
		try {
			await action();
			await ondone(result);
		} catch (error) {
			failure = errorText(error, 'deleteCategory');
		} finally {
			working = false;
		}
	}

	function save(event: SubmitEvent) {
		event.preventDefault();
		submitted = true;
		if (problem) return;
		const wanted = name.trim();
		void run(async () => {
			if (!category) {
				const primary = parent ?? wanted;
				const secondary = parent === undefined ? null : wanted;
				await api.addCategories([{ year, category_type: type, primary, secondary }]);
			} else if (wanted !== category.name) {
				await api.renameCategory(category.id, wanted);
			}
		}, wanted);
	}
</script>

{#if asking && category}
	<p class="mt-1 text-muted">{t.categories.deleteText(category.name)}</p>
	<div class="mt-5 flex flex-col gap-3">
		{#if failure}<Alert message={failure} />{/if}
		<Button
			variant="danger"
			loading={working}
			onclick={() => run(() => api.deleteCategory(category.id), null)}
		>
			{t.common.delete}
		</Button>
		<Button variant="secondary" disabled={working} onclick={() => (asking = false)}>
			{t.common.cancel}
		</Button>
	</div>
{:else}
	<form class="mt-4 flex flex-col gap-4" onsubmit={save} novalidate>
		<TextField
			label={t.form.name}
			autocomplete="off"
			hint={category ? t.categories.renameHint : undefined}
			error={submitted && problem ? t.categories.problems[problem] : undefined}
			bind:value={name}
		/>
		{#if failure}<Alert message={failure} />{/if}
		<Button type="submit" loading={working}>{t.common.save}</Button>
		{#if category && hasChildren}
			<p class="text-caption text-muted">{t.categories.deleteChildrenFirst}</p>
		{:else if category}
			<Button
				variant="secondary"
				disabled={working}
				onclick={() => {
					failure = '';
					asking = true;
				}}
			>
				{t.common.delete}
			</Button>
		{/if}
	</form>
{/if}
