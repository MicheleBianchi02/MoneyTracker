<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import { toast } from '#lib/toast.svelte.ts';
</script>

<!-- Always present, so that screen readers notice the text when it appears. -->
<div
	role="status"
	class="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+6.5rem)] z-20 flex justify-center px-4"
>
	{#if toast.message}
		<p
			class="flex animate-page items-center gap-2 rounded-field bg-neutral px-4 py-3 text-neutral-content shadow-card"
		>
			<Check size={20} aria-hidden="true" />
			{toast.message}
		</p>
	{/if}
</div>
