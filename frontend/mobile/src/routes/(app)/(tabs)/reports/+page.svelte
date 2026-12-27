<!-- Placeholder until phase 6. -->
<script lang="ts">
	import ChartColumn from '@lucide/svelte/icons/chart-column';
	import StateMessage from '#lib/components/StateMessage.svelte';
	import { t } from '#lib/i18n/index.ts';
</script>

<svelte:head><title>{t.nav.reports} · {t.appName}</title></svelte:head>

<h1 class="py-2">{t.nav.reports}</h1>
<div class="surface">
	<StateMessage icon={ChartColumn} title={t.comingSoon.title} text={t.comingSoon.reports} />
</div>
