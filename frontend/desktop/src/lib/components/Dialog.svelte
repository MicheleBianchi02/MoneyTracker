<!-- The browser's own dialog: it keeps the focus inside, and Esc closes it. -->
<script lang="ts">
	import X from '@lucide/svelte/icons/x';
	import type { Snippet } from 'svelte';
	import { t } from '#lib/i18n/index.ts';
	import IconButton from './IconButton.svelte';

	type Props = { open: boolean; title: string; onclose: () => unknown; children: Snippet };

	let { open, title, onclose, children }: Props = $props();

	const id = $props.id();
	let dialog = $state<HTMLDialogElement>();

	$effect(() => {
		if (open && !dialog?.open) dialog?.showModal();
		if (!open && dialog?.open) dialog.close();
	});
</script>

<!-- A press on the dialog itself, and not on its content, is on the backdrop. -->
<dialog
	bind:this={dialog}
	aria-labelledby="{id}-title"
	class="m-auto w-[min(26rem,calc(100vw-2rem))] animate-pop floating p-0 text-base-content backdrop:bg-black/40"
	oncancel={(event) => {
		event.preventDefault();
		void onclose();
	}}
	onpointerdown={(event) => event.target === dialog && void onclose()}
>
	{#if open}
		<div class="p-5">
			<header class="flex items-start justify-between gap-3">
				<h2 id="{id}-title" class="pt-1 text-base font-semibold break-words">{title}</h2>
				<IconButton icon={X} label={t.common.close} onclick={() => void onclose()} />
			</header>
			{@render children()}
		</div>
	{/if}
</dialog>
