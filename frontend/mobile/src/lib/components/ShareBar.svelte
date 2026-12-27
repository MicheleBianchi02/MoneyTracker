<!-- An amount with a bar that compares it to the others. fraction goes from 0 to 1. -->
<script lang="ts">
	import Amount from './Amount.svelte';
	import CategoryBadge from './CategoryBadge.svelte';

	type Props = {
		category: string;
		title: string;
		detail?: string;
		value: number;
		currency: string;
		fraction: number;
	};

	let { category, title, detail, value, currency, fraction }: Props = $props();
</script>

<span class="flex min-h-12 items-center gap-3">
	<CategoryBadge name={category} />
	<span class="min-w-0 flex-1">
		<span class="flex flex-wrap justify-between gap-x-3">
			<span class="min-w-0 truncate">{title}</span>
			<span class="ml-auto font-semibold"><Amount {value} {currency} tone="unsigned" /></span>
		</span>
		{#if detail}<span class="block truncate text-caption text-muted">{detail}</span>{/if}
		<span class="mt-1.5 block h-2 overflow-hidden rounded-full bg-base-300" aria-hidden="true">
			<!-- Slid into place with a transform, which is cheap to animate. -->
			<span
				class="block h-full animate-bar rounded-full bg-primary"
				style:transform="translateX({(fraction - 1) * 100}%)"
			></span>
		</span>
	</span>
</span>
