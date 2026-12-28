<script lang="ts">
	import '../app.css';
	import Power from '@lucide/svelte/icons/power';
	import { onMount } from 'svelte';
	import { onNavigate } from '$app/navigation';
	import { appControl } from '#lib/app-control.svelte.ts';
	import StateMessage from '#lib/components/StateMessage.svelte';
	import Toast from '#lib/components/Toast.svelte';
	import { t } from '#lib/i18n/index.ts';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	onMount(() => {
		document.getElementById('splash')?.remove();
		void appControl.start();
	});

	// Cross-fades between screens, in the browsers that can. Not within the same screen:
	// there, only what changes moves.
	onNavigate(({ from, to, complete }) => {
		if (!document.startViewTransition || from?.route.id === to?.route.id) return;
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		return new Promise((resolve) => {
			document.startViewTransition(async () => {
				resolve();
				await complete.catch(() => {});
			});
		});
	});
</script>

{#if appControl.closed}
	<main class="mx-auto grid min-h-dvh max-w-md place-items-center p-4">
		<div class="surface">
			<StateMessage icon={Power} title={t.quit.closedTitle} text={t.quit.closed} />
		</div>
	</main>
{:else}
	{@render children()}
	<Toast />
{/if}
