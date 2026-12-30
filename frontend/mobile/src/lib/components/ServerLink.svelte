<!-- Which server the app uses, and the way to change it. -->
<script lang="ts">
	import { resolve } from '$app/paths';
	import { t } from '#lib/i18n/index.ts';
	import { getServer } from '#lib/server-address.ts';
</script>

<p class="text-center text-caption break-words text-muted">
	{getServer()}
	<a class="block p-3 text-base font-medium text-primary" href={resolve('server')}>
		{t.server.change}
	</a>
</p>
