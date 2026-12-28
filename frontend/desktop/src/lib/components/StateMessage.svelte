<!-- Shared layout of the empty and error states. -->
<script lang="ts">
	import type { LucideIcon } from '@lucide/svelte';
	import type { Snippet } from 'svelte';

	type Props = { icon: LucideIcon; title: string; text: string; action?: Snippet };

	let { icon: Icon, title, text, action }: Props = $props();
</script>

<div class="flex flex-col items-center gap-2 px-6 py-10 text-center">
	<div class="mb-2 grid size-14 place-items-center rounded-full bg-primary/10 text-primary">
		<Icon size="1.625rem" aria-hidden="true" />
	</div>
	<p class="font-semibold">{title}</p>
	<p class="text-muted">{text}</p>
	{#if action}<div class="mt-3 w-full max-w-56">{@render action()}</div>{/if}
</div>
