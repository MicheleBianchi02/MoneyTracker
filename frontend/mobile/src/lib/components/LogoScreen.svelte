<!-- The screens before the app itself: server, login and sign-up. -->
<script lang="ts">
	import Wallet from '@lucide/svelte/icons/wallet';
	import type { Snippet } from 'svelte';
	import { t } from '#lib/i18n/index.ts';

	let { children }: { children: Snippet } = $props();
</script>

<main class="mx-auto flex min-h-dvh max-w-md animate-page flex-col justify-center gap-6 p-4">
	<div class="flex flex-col items-center gap-3">
		<div class="grid size-16 place-items-center rounded-box hero-gradient">
			<Wallet size={32} aria-hidden="true" />
		</div>
		<p class="font-semibold">{t.appName}</p>
	</div>
	{@render children()}
</main>
