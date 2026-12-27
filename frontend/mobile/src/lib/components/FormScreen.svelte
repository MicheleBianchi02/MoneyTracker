<!-- Frame of the screens with a form: a close button and no bottom bar. -->
<script lang="ts">
	import X from '@lucide/svelte/icons/x';
	import type { Snippet } from 'svelte';
	import { t } from '#lib/i18n/index.ts';

	type Props = { title: string; onclose: () => void; action?: Snippet; children: Snippet };

	let { title, onclose, action, children }: Props = $props();
</script>

<main
	class="mx-auto flex min-h-dvh max-w-md animate-page flex-col gap-3 p-4 pt-[calc(env(safe-area-inset-top)+1rem)] pb-0"
>
	<header class="grid grid-cols-[48px_minmax(0,1fr)_48px] items-center">
		<button
			type="button"
			aria-label={t.common.close}
			class="grid size-[48px] place-items-center rounded-field"
			onclick={onclose}
		>
			<X aria-hidden="true" />
		</button>
		<h1 class="text-center">{title}</h1>
		{@render action?.()}
	</header>
	{@render children()}
</main>
