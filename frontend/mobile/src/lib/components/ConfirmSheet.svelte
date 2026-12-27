<script lang="ts">
	import { t } from '#lib/i18n/index.ts';
	import Alert from './Alert.svelte';
	import BottomSheet from './BottomSheet.svelte';
	import Button from './Button.svelte';

	type Props = {
		open: boolean;
		title: string;
		text: string;
		confirmLabel: string;
		failure?: string;
		loading?: boolean;
		onconfirm: () => void;
		oncancel: () => void;
	};

	let { open, title, text, confirmLabel, failure, loading, onconfirm, oncancel }: Props = $props();
</script>

<BottomSheet {open} {title} onclose={oncancel}>
	<p class="mt-1 text-muted">{text}</p>
	<div class="mt-5 flex flex-col gap-3">
		{#if failure}<Alert message={failure} />{/if}
		<Button variant="danger" {loading} onclick={onconfirm}>{confirmLabel}</Button>
		<Button variant="secondary" disabled={loading} onclick={oncancel}>{t.common.cancel}</Button>
	</div>
</BottomSheet>
