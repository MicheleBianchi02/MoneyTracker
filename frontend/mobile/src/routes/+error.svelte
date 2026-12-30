<script lang="ts">
	import SearchX from '@lucide/svelte/icons/search-x';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import Button from '#lib/components/Button.svelte';
	import ErrorState from '#lib/components/ErrorState.svelte';
	import ServerLink from '#lib/components/ServerLink.svelte';
	import StateMessage from '#lib/components/StateMessage.svelte';
	import { t } from '#lib/i18n/index.ts';
	import { isAndroidApp } from '#lib/server-address.ts';
</script>

<main class="mx-auto grid min-h-dvh max-w-md place-items-center p-4">
	{#if page.status === 404}
		<StateMessage icon={SearchX} title={t.errors.notFoundTitle} text={t.errors.notFound}>
			{#snippet action()}
				<Button onclick={() => goto(resolve(''))}>{t.errors.goHome}</Button>
			{/snippet}
		</StateMessage>
	{:else}
		<div>
			<ErrorState message={page.error?.message ?? ''} onretry={() => location.reload()} />
			{#if isAndroidApp}
				<p class="mb-4 px-6 text-center text-muted">{t.server.vpn}</p>
				<ServerLink />
			{/if}
		</div>
	{/if}
</main>
