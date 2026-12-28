<!--
	A box above a point of a chart, which must be its positioned parent. It never sticks
	out on the sides: at the left end it starts at the point, at the right end it ends there.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';

	/** x: from 0 to 100, from left to right. */
	let { x, children }: { x: number; children: Snippet } = $props();
</script>

<div
	class="pointer-events-none absolute bottom-full z-20 mb-2 w-max max-w-64 floating px-3 py-2 text-left text-caption font-normal text-base-content"
	style:left="{x}%"
	style:transform="translateX(-{x}%)"
	aria-hidden="true"
>
	{@render children()}
</div>
