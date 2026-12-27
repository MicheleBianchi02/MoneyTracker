<script lang="ts">
	import '../app.css';
	import { onMount } from 'svelte';
	import Toast from '#lib/components/Toast.svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	onMount(() => document.getElementById('splash')?.remove());
</script>

{@render children()}
<Toast />
