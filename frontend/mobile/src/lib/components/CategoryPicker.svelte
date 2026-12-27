<script lang="ts">
	import type { PrimaryCategory } from '@moneytracker/core';
	import Plus from '@lucide/svelte/icons/plus';
	import type { Snippet } from 'svelte';
	import { t } from '#lib/i18n/index.ts';
	import CategoryBadge from './CategoryBadge.svelte';

	type Props = {
		label: string;
		categories: PrimaryCategory[];
		primary: string | null;
		secondary: string | null;
		error?: string;
		/** Asked to create a category, or a subcategory of the chosen one. */
		onadd: (parent?: string) => unknown;
	};

	let {
		label,
		categories,
		primary = $bindable(),
		secondary = $bindable(),
		error,
		onadd
	}: Props = $props();

	const id = $props.id();
	let secondaries = $derived(categories.find(({ name }) => name === primary)?.secondaries ?? []);

	function choosePrimary(name: string) {
		primary = name;
		secondary = null;
	}
</script>

{#snippet chip(group: string, checked: boolean, choose: () => void, content: Snippet)}
	<label
		class="flex min-h-12 max-w-full cursor-pointer items-center gap-2 rounded-field border border-base-300 px-3 has-checked:border-primary has-checked:bg-primary/10 has-checked:font-semibold has-checked:text-primary has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary"
	>
		<input type="radio" class="sr-only" name="{id}-{group}" {checked} onchange={choose} />
		{@render content()}
	</label>
{/snippet}

{#snippet addChip(name: string, parent?: string)}
	<button
		type="button"
		aria-label={name}
		class="flex min-h-12 items-center gap-1.5 rounded-field border border-dashed border-muted px-3 font-medium text-muted"
		onclick={() => onadd(parent)}
	>
		<Plus size={16} aria-hidden="true" />
		{t.categories.new}
	</button>
{/snippet}

<div role="radiogroup" aria-label={label} aria-describedby={error ? `${id}-error` : undefined}>
	<p class="mb-2 text-caption font-medium" aria-hidden="true">{label}</p>
	<div class="flex flex-wrap gap-2">
		{#each categories as { id: key, name } (key)}
			{#snippet content()}
				<CategoryBadge {name} small />
				<span class="min-w-0 break-words">{name}</span>
			{/snippet}
			{@render chip('primary', primary === name, () => choosePrimary(name), content)}
		{/each}
		{@render addChip(t.categories.add)}
	</div>
</div>
{#if error}<p id="{id}-error" class="text-caption text-error">{error}</p>{/if}

{#if secondaries.length > 0}
	<div role="radiogroup" aria-label={t.form.subcategory} class="animate-fade">
		<p class="mb-2 text-caption font-medium" aria-hidden="true">{t.form.subcategory}</p>
		<div class="flex flex-wrap gap-2">
			{#snippet none()}{t.form.noSubcategory}{/snippet}
			{@render chip('secondary', secondary === null, () => (secondary = null), none)}
			{#each secondaries as { id: key, name } (key)}
				{#snippet content()}<span class="min-w-0 break-words">{name}</span>{/snippet}
				{@render chip('secondary', secondary === name, () => (secondary = name), content)}
			{/each}
			{#if primary !== null}{@render addChip(t.categories.addSub, primary)}{/if}
		</div>
	</div>
{/if}
