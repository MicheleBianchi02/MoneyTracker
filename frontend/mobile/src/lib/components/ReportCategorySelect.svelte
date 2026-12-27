<!-- Chooses one of the categories of a report, or none. -->
<script lang="ts">
	import { isSameCategory, type ReportCategory } from '@moneytracker/core';
	import { formatCategory } from '#lib/i18n/index.ts';

	type Props = {
		label: string;
		/** What it says when none is chosen. */
		none: string;
		categories: ReportCategory[];
		value: ReportCategory | undefined;
		onchange: (category: ReportCategory | undefined) => unknown;
	};

	let { label, none, categories, value, onchange }: Props = $props();

	/** Position in categories. -1: none. */
	let chosen = $derived(value ? categories.findIndex((other) => isSameCategory(other, value)) : -1);
</script>

<select
	aria-label={label}
	class="select h-12 w-full text-base"
	bind:value={() => chosen, (index: number) => void onchange(categories[index])}
>
	<option value={-1}>{none}</option>
	{#each categories as category, index (index)}
		<option value={index}>{formatCategory(category)}</option>
	{/each}
</select>
