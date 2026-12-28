<!--
	A box above a point of a chart, which must be its positioned parent. It never sticks
	out on the sides: at the left end it starts at the point, at the right end it ends there.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';

	/** x: from 0 to 100, from left to right. y: from 0 to 100, from top to bottom. */
	let { x, y = 0, children }: { x: number; y?: number; children: Snippet } = $props();
</script>

<div
	class="pointer-events-none absolute z-20 mb-2 w-max max-w-72 floating px-3 py-2 text-left text-caption font-normal text-base-content"
	style:left="{x}%"
	style:bottom="{100 - y}%"
	style:transform="translateX(-{x}%)"
	aria-hidden="true"
>
	{@render children()}
</div>
