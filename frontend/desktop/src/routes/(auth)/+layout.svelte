<script lang="ts">
	import { page } from '$app/state';
	import Logo from '#lib/components/Logo.svelte';
	import { t } from '#lib/i18n/index.ts';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

{#key page.route.id}
	<main class="mx-auto flex min-h-dvh max-w-sm animate-page flex-col justify-center gap-6 p-4">
		<div class="flex flex-col items-center gap-3">
			<Logo large />
			<p class="text-lg font-semibold">{t.appName}</p>
		</div>
		{@render children()}
	</main>
{/key}
