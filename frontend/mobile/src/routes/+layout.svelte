<script lang="ts">
	import '../app.css';
	import { onMount } from 'svelte';
	import Toast from '#lib/components/Toast.svelte';
	import { isAndroidApp } from '#lib/server-address.ts';
	import { applyTheme, getSavedTheme } from '#lib/theme.ts';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	onMount(() => {
		document.getElementById('splash')?.remove();
		if (!isAndroidApp) return;
		applyTheme(getSavedTheme());
		void import('#lib/android.ts').then(({ handleBack }) => handleBack());
	});
</script>

{@render children()}
<Toast />
