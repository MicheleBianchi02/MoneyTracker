<!-- A category with its amount and a bar. fraction goes from 0 to 1. -->
<script lang="ts">
	import Amount from './Amount.svelte';
	import CategoryBadge from './CategoryBadge.svelte';

	type Props = { name: string; total: number; fraction: number; currency: string };

	let { name, total, fraction, currency }: Props = $props();
</script>

<div class="flex items-center gap-3">
	<CategoryBadge {name} />
	<div class="min-w-0 flex-1">
		<div class="flex flex-wrap justify-between gap-x-3">
			<span class="min-w-0 truncate">{name}</span>
			<span class="ml-auto font-semibold"><Amount value={total} {currency} tone="unsigned" /></span>
		</div>
		<div class="mt-1.5 h-2 overflow-hidden rounded-full bg-base-300" aria-hidden="true">
			<!-- Slid into place with a transform, which is cheap to animate. -->
			<div
				class="h-full animate-bar rounded-full bg-primary"
				style:transform="translateX({(fraction - 1) * 100}%)"
			></div>
		</div>
	</div>
</div>
