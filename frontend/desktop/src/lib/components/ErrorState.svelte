<script lang="ts">
	import CloudAlert from '@lucide/svelte/icons/cloud-alert';
	import { t } from '#lib/i18n/index.ts';
	import Button from './Button.svelte';
	import StateMessage from './StateMessage.svelte';

	let { message, onretry }: { message: string; onretry: () => unknown } = $props();

	let retrying = $state(false);

	async function retry() {
		retrying = true;
		await onretry();
		retrying = false;
	}
</script>

<div role="alert">
	<StateMessage icon={CloudAlert} title={t.errors.title} text={message}>
		{#snippet action()}
			<Button onclick={retry} loading={retrying}>{t.common.retry}</Button>
		{/snippet}
	</StateMessage>
</div>
