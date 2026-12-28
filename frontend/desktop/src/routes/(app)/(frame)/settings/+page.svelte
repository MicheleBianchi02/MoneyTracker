<script lang="ts">
	import Segmented from '#lib/components/Segmented.svelte';
	import { t } from '#lib/i18n/index.ts';
	import { getListView, setListView, type ListView } from '#lib/list-view.ts';

	const listViews: ListView[] = ['cards', 'tables'];
	let listView = $state(getListView());
</script>

<svelte:head><title>{t.settings.title} · {t.appName}</title></svelte:head>

<h1 class="pt-5">{t.settings.title}</h1>
<section class="mt-4 flex flex-col gap-3 surface p-5">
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
</section>
