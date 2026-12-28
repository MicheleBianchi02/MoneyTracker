<script lang="ts">
	import { t } from '#lib/i18n/index.ts';
	import Alert from './Alert.svelte';
	import Button from './Button.svelte';
	import Dialog from './Dialog.svelte';

	type Props = {
		open: boolean;
		title: string;
		text: string;
		confirmLabel: string;
		cancelLabel?: string;
		/** Not for something that destroys data. */
		harmless?: boolean;
		failure?: string;
		loading?: boolean;
		onconfirm: () => void;
		oncancel: () => void;
	};

	let {
		open,
		title,
		text,
		confirmLabel,
		cancelLabel = t.common.cancel,
		harmless = false,
		failure,
		loading,
		onconfirm,
		oncancel
	}: Props = $props();
</script>

<Dialog {open} {title} onclose={oncancel}>
	<p class="mt-1 break-words text-muted">{text}</p>
	{#if failure}<div class="mt-4"><Alert message={failure} /></div>{/if}
	<div class="mt-5 flex flex-wrap justify-end gap-2">
		<Button variant="secondary" disabled={loading} onclick={oncancel}>{cancelLabel}</Button>
		<Button variant={harmless ? 'primary' : 'danger'} {loading} onclick={onconfirm}>
			{confirmLabel}
		</Button>
	</div>
</Dialog>
