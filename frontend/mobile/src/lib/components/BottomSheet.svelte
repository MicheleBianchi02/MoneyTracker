<!-- A dialog that slides up from the bottom. The owner decides when it is open. -->
<script lang="ts">
	import type { Snippet } from 'svelte';

	type Props = { open: boolean; title: string; onclose: () => void; children: Snippet };

	let { open, title, onclose, children }: Props = $props();

	const id = $props.id();
	let dialog = $state<HTMLDialogElement>();

	$effect(() => {
		if (open) dialog?.showModal();
		else dialog?.close();
	});
</script>

<!-- cancel: Escape. close: the browser closed it itself, as Android's Back button may do. -->
<dialog
	bind:this={dialog}
	aria-labelledby="{id}-title"
	class="mx-auto mt-auto mb-0 w-full max-w-md rounded-t-box bg-base-100 p-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] text-base-content backdrop:bg-black/50 open:animate-sheet"
	oncancel={(event) => {
		event.preventDefault();
		onclose();
	}}
	onclose={() => {
		if (open) onclose();
	}}
	onclick={(event) => {
		if (event.target === dialog && event.clientY < dialog.getBoundingClientRect().top) onclose();
	}}
>
	<h2 id="{id}-title" class="text-title font-semibold">{title}</h2>
	{@render children()}
</dialog>
