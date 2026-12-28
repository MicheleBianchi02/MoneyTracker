<!-- For a year without categories: copy those of another year, or start fresh. -->
<script lang="ts">
	import { copyCategoriesToYear, yearToCopy } from '@moneytracker/core';
	import { api } from '#lib/api.ts';
	import { errorText } from '#lib/errors.ts';
	import { t } from '#lib/i18n/index.ts';
	import Alert from './Alert.svelte';
	import Button from './Button.svelte';
	import CategorySuggestions from './CategorySuggestions.svelte';
	import ErrorState from './ErrorState.svelte';
	import Skeleton from './Skeleton.svelte';

	let { year, onsaved }: { year: number; onsaved: () => unknown } = $props();

	let loading = $derived(load(year));
	let fresh = $state(false);
	let copying = $state(false);
	let failure = $state('');

	async function load(wanted: number) {
		const rows = await api.listCategories();
		const source = yearToCopy(rows, wanted);
		return { source, rows: rows.filter((row) => row.year === source) };
	}

	async function copy(rows: Awaited<typeof loading>['rows']) {
		if (copying) return;
		copying = true;
		failure = '';
		try {
			await api.addCategories(copyCategoriesToYear(rows, year));
			await onsaved();
		} catch (error) {
			failure = errorText(error);
		} finally {
			copying = false;
		}
	}
</script>

{#await loading}
	<div role="status" aria-label={t.common.loading}><Skeleton class="h-28 rounded-field" /></div>
{:then { source, rows }}
	{#if fresh || source === null}
		<CategorySuggestions {year} {onsaved} />
	{:else}
		<div class="flex flex-col gap-3">
			<div>
				<p class="font-semibold">{t.setup.emptyYear(year)}</p>
				<p class="text-muted">{t.setup.emptyYearText}</p>
			</div>
			{#if failure}<Alert message={failure} />{/if}
			<Button loading={copying} onclick={() => copy(rows)}>{t.setup.copyFrom(source)}</Button>
			<Button variant="secondary" disabled={copying} onclick={() => (fresh = true)}>
				{t.setup.startFresh}
			</Button>
		</div>
	{/if}
{:catch error}
	<ErrorState message={errorText(error)} onretry={() => (loading = load(year))} />
{/await}
