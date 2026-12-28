<script lang="ts">
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import { t } from '#lib/i18n/index.ts';
</script>

<p class="flex items-start gap-2 rounded-field bg-warning/10 p-3 text-caption text-warning">
	<TriangleAlert size="1rem" class="shrink-0" aria-hidden="true" />
	{t.common.rateWarning}
</p>
