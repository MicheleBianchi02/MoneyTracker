<script lang="ts">
	import { page } from '$app/state';
	import LogoScreen from '#lib/components/LogoScreen.svelte';
	import ServerLink from '#lib/components/ServerLink.svelte';
	import { isAndroidApp } from '#lib/server-address.ts';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

{#key page.route.id}
	<LogoScreen>
		{@render children()}
		{#if isAndroidApp}<ServerLink />{/if}
	</LogoScreen>
{/key}
