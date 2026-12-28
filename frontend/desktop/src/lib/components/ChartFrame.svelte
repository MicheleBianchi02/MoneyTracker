<!--
	Grid lines with their values, and room for the labels below. The chart itself is drawn
	by children, which get a function from a value to its distance from the top in percent.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { formatCompact } from '#lib/i18n/index.ts';

	type Props = Omit<HTMLAttributes<HTMLDivElement>, 'children'> & {
		/** From chartScale or chartRange. */
		lines: number[];
		/** The height of the drawing. */
		size?: string;
		/** Grows with a flex container. size is then the least. */
		grows?: boolean;
		children: Snippet<[(value: number) => number]>;
		/** Under the chart, as wide as it. */
		labels: Snippet;
	};

	let { lines, size = 'h-56', grows = false, children, labels, ...rest }: Props = $props();

	let bottom = $derived(lines[0] ?? 0);
	let top = $derived(lines.at(-1) ?? 1);
	const y = (value: number) => ((top - value) / (top - bottom)) * 100;
</script>

<div
	class={[
		'grid grid-cols-[auto_minmax(0,1fr)] grid-rows-[minmax(0,1fr)_auto] gap-x-2 pr-1.5 text-tiny text-muted',
		grows && 'flex-1'
	]}
>
	<div class="relative w-8" aria-hidden="true">
		{#each lines as value (value)}
			<span class="absolute right-0 -translate-y-1/2 tabular-nums" style:top="{y(value)}%">
				{formatCompact(value).replace('-', '−')}
			</span>
		{/each}
	</div>
	<div class={['relative', size]} {...rest}>
		{#each lines as value (value)}
			<span
				class={['absolute inset-x-0 h-px', value === 0 ? 'bg-muted/50' : 'bg-base-300']}
				style:top="{y(value)}%"
				aria-hidden="true"
			></span>
		{/each}
		{@render children(y)}
	</div>
	<div class="relative col-start-2 mt-2 min-h-4">{@render labels()}</div>
</div>
