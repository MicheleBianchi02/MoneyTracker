<!-- An amount with a bar that compares it to the others. fraction goes from 0 to 1. -->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import CategoryBadge from './CategoryBadge.svelte';

	type Props = {
		/** Shows the category's badge. */
		category?: string;
		title: string;
		detail?: string;
		amount: Snippet;
		fraction: number;
	};

	let { category, title, detail, amount, fraction }: Props = $props();
</script>

<!-- With a very large text size, the badge moves to its own line. -->
<span class="flex min-h-12 flex-wrap items-center gap-x-3 gap-y-1">
	{#if category}<CategoryBadge name={category} />{/if}
	<span class="min-w-0 flex-1 basis-28">
		<span class="flex flex-wrap justify-between gap-x-3">
			<span class="min-w-0">
				<span class="block truncate">{title}</span>
				{#if detail}<span class="block truncate text-caption text-muted">{detail}</span>{/if}
			</span>
			<span class="ml-auto min-w-0 text-right break-words">{@render amount()}</span>
		</span>
		<span class="mt-1.5 block h-2 overflow-hidden rounded-full bg-base-300" aria-hidden="true">
			<!-- Slid into place with a transform, which is cheap to animate. -->
			<span
				class="block h-full animate-bar rounded-full bg-primary"
				style:transform="translateX({(fraction - 1) * 100}%)"
			></span>
		</span>
	</span>
</span>
