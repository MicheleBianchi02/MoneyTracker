<!-- Placeholder until phase 3. Form screens have no bottom bar. -->
<script lang="ts">
	import Plus from '@lucide/svelte/icons/plus';
	import X from '@lucide/svelte/icons/x';
	import { resolve } from '$app/paths';
	import StateMessage from '#lib/components/StateMessage.svelte';
	import { t } from '#lib/i18n/index.ts';
</script>

<svelte:head><title>{t.comingSoon.newTransaction} · {t.appName}</title></svelte:head>

<main class="mx-auto flex max-w-md animate-page flex-col gap-3 p-4">
	<header class="grid grid-cols-[3rem_1fr_3rem] items-center">
		<a
			href={resolve('')}
			aria-label={t.common.close}
			class="grid size-12 place-items-center rounded-field"
		>
			<X aria-hidden="true" />
		</a>
		<h1 class="text-center">{t.comingSoon.newTransaction}</h1>
	</header>
	<div class="surface">
		<StateMessage icon={Plus} title={t.comingSoon.title} text={t.comingSoon.add} />
	</div>
</main>
