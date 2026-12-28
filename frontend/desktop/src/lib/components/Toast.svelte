<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import { toast } from '#lib/toast.svelte.ts';
</script>

<!-- Always present, so that screen readers notice the text when it appears. -->
<div
	role="status"
	class="pointer-events-none fixed inset-x-0 bottom-6 z-40 flex justify-center px-4"
>
	{#if toast.message}
		<p
			class="flex animate-page items-center gap-2 rounded-field bg-neutral px-4 py-2.5 text-neutral-content shadow-float"
		>
			<Check size="1rem" aria-hidden="true" />
			{toast.message}
		</p>
	{/if}
</div>
