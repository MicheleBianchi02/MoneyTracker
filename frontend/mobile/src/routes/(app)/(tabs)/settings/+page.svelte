<!-- Phase 5 adds currencies, number format and account changes. -->
<script lang="ts">
	import { errorMessage } from '@moneytracker/core';
	import { invalidate } from '$app/navigation';
	import { api } from '#lib/api.ts';
	import Alert from '#lib/components/Alert.svelte';
	import Button from '#lib/components/Button.svelte';
	import Segmented from '#lib/components/Segmented.svelte';
	import { t } from '#lib/i18n/index.ts';
	import { getListView, setListView, type ListView } from '#lib/list-view.ts';
	import { endSession } from '#lib/session.ts';
	import { applyTheme, type Theme } from '#lib/theme.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const themes: Theme[] = ['system', 'light', 'dark'];
	let theme = $derived(data.settings.theme.value);
	const listViews: ListView[] = ['cards', 'table'];
	let listView = $state(getListView());
	let failure = $state('');

	async function changeTheme(choice: Theme) {
		const previous = theme;
		failure = '';
		theme = choice;
		applyTheme(choice);
		try {
			await api.setSetting('theme', choice);
			await invalidate('app:settings');
		} catch (error) {
			theme = previous;
			applyTheme(previous);
			failure = errorMessage(error);
		}
	}
</script>

<svelte:head><title>{t.settings.title} · {t.appName}</title></svelte:head>

<h1 class="py-2">{t.settings.title}</h1>

{#if failure}<Alert message={failure} />{/if}

<section class="flex flex-col gap-3 surface p-4">
	<h2 class="font-semibold">{t.settings.theme}</h2>
	<Segmented
		name="theme"
		label={t.settings.theme}
		options={themes.map((value) => ({ value, label: t.settings.themes[value] }))}
		value={theme}
		onchange={changeTheme}
	/>
</section>

<section class="flex flex-col gap-3 surface p-4">
	<h2 class="font-semibold">{t.settings.listView}</h2>
	<Segmented
		name="list-view"
		label={t.settings.listView}
		options={listViews.map((value) => ({ value, label: t.settings.listViews[value] }))}
		value={listView}
		onchange={(choice: ListView) => {
			listView = choice;
			setListView(choice);
		}}
	/>
	<p class="text-caption text-muted">{t.settings.listViewHint}</p>
</section>

<section class="flex flex-col gap-3 surface p-4">
	<h2 class="font-semibold">{t.settings.account}</h2>
	<p class="break-words text-muted">{t.settings.loggedInAs(data.user.username)}</p>
	<Button variant="secondary" onclick={() => endSession()}>{t.settings.logout}</Button>
</section>
