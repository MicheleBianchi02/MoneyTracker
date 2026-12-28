<!--
	Categories to choose from. With the keyboard: the arrows move, and typing the first
	letters of a name jumps to it.
-->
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
	const TYPING_PAUSE = 700;
	let secondaries = $derived(categories.find(({ name }) => name === primary)?.secondaries ?? []);

	function choosePrimary(name: string) {
		if (name === primary) return;
		primary = name;
		secondary = null;
	}

	let typed = '';
	let typedAt = 0;

	function jump(event: KeyboardEvent & { currentTarget: HTMLElement }) {
		if (event.key.length !== 1 || event.ctrlKey || event.altKey || event.metaKey) return;
		if (event.key === ' ') return; // chooses the option in focus
		const letter = event.key.toLocaleLowerCase();
		const inputs = [...event.currentTarget.querySelectorAll('input')];
		const find = (start: string) =>
			inputs.find((input) => input.value.toLocaleLowerCase().startsWith(start));

		const now = Date.now();
		const continued = now - typedAt < TYPING_PAUSE ? typed + letter : letter;
		typedAt = now;
		typed = find(continued) ? continued : letter; // or the start of another name
		const match = find(typed);
		if (!match) return;
		event.preventDefault();
		match.focus();
		match.click();
	}
</script>

{#snippet chip(
	group: string,
	value: string,
	checked: boolean,
	choose: () => void,
	content: Snippet
)}
	<label
		class="flex min-h-8 max-w-full cursor-pointer items-center gap-1.5 rounded-field border border-base-300 px-2.5 py-0.5 transition-colors hover:border-primary/60 has-checked:border-primary has-checked:bg-primary/10 has-checked:font-semibold has-checked:text-primary has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary"
	>
		<input type="radio" class="sr-only" name="{id}-{group}" {value} {checked} onchange={choose} />
		{@render content()}
	</label>
{/snippet}

{#snippet addChip(name: string, parent?: string)}
	<button
		type="button"
		aria-label={name}
		title={name}
		class="flex min-h-8 items-center gap-1 rounded-field border border-dashed border-muted/60 px-2.5 text-muted hover:border-primary hover:text-primary"
		onclick={() => onadd(parent)}
	>
		<Plus size="0.875rem" aria-hidden="true" />
		{t.categories.new}
	</button>
{/snippet}

<div
	role="radiogroup"
	tabindex="-1"
	aria-label={label}
	aria-describedby={error ? `${id}-error` : undefined}
	onkeydown={jump}
>
	<p class="mb-1.5 text-caption font-medium" aria-hidden="true">{label}</p>
	<div class="flex flex-wrap gap-1.5">
		{#each categories as { id: key, name } (key)}
			{#snippet content()}
				<CategoryBadge {name} size="tiny" />
				<span class="min-w-0 break-words">{name}</span>
			{/snippet}
			{@render chip('primary', name, primary === name, () => choosePrimary(name), content)}
		{/each}
		{@render addChip(t.categories.add)}
	</div>
</div>
{#if error}<p id="{id}-error" class="text-caption text-error">{error}</p>{/if}

{#if primary !== null && secondaries.length > 0}
	<div
		role="radiogroup"
		tabindex="-1"
		aria-label={t.form.subcategory}
		class="animate-fade"
		onkeydown={jump}
	>
		<p class="mb-1.5 text-caption font-medium" aria-hidden="true">{t.form.subcategory}</p>
		<div class="flex flex-wrap gap-1.5">
			{#snippet none()}{t.form.noSubcategory}{/snippet}
			{@render chip('secondary', '', secondary === null, () => (secondary = null), none)}
			{#each secondaries as { id: key, name } (key)}
				{#snippet content()}<span class="min-w-0 break-words">{name}</span>{/snippet}
				{@render chip('secondary', name, secondary === name, () => (secondary = name), content)}
			{/each}
			{@render addChip(t.categories.addSub, primary)}
		</div>
	</div>
{/if}
