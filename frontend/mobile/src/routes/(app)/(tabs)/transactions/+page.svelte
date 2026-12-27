<!-- Placeholder until phase 3. -->
<script lang="ts">
	import List from '@lucide/svelte/icons/list';
	import StateMessage from '#lib/components/StateMessage.svelte';
	import { t } from '#lib/i18n/index.ts';
</script>

<svelte:head><title>{t.nav.transactions} · {t.appName}</title></svelte:head>

<h1 class="py-2">{t.nav.transactions}</h1>
<div class="surface">
	<StateMessage icon={List} title={t.comingSoon.title} text={t.comingSoon.transactions} />
</div>
