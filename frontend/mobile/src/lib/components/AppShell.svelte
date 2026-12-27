<!-- Frame of the main screens: scrolling content above the bottom bar. -->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { page } from '$app/state';
	import BottomNav from './BottomNav.svelte';

	let { children }: { children: Snippet } = $props();
</script>

{#key page.route.id}
	<main
		class="mx-auto flex max-w-md animate-page flex-col gap-3 p-4 pt-[calc(env(safe-area-inset-top)+1rem)] pb-[calc(env(safe-area-inset-bottom)+7rem)]"
	>
		{@render children()}
	</main>
{/key}
<BottomNav />
