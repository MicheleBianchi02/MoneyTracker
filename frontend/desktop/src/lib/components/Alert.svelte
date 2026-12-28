<script lang="ts">
	import CircleAlert from '@lucide/svelte/icons/circle-alert';

	let { message }: { message: string } = $props();
</script>

<p role="alert" class="flex items-start gap-2 rounded-field bg-error/10 p-3 text-error">
	<CircleAlert size="1rem" class="mt-0.5 shrink-0" aria-hidden="true" />
	{message}
</p>
