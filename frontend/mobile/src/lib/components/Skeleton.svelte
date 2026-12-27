<!-- A grey placeholder while data loads. Size and round it with class. -->
<script lang="ts">
	import type { ClassValue } from 'svelte/elements';

	let { class: className }: { class: ClassValue } = $props();
</script>

<div class={['animate-pulse bg-base-300', className]} aria-hidden="true"></div>
