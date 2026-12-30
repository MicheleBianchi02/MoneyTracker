<script lang="ts">
	import { errorMessage, type ValueFormat } from '@moneytracker/core';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { invalidate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { api } from '#lib/api.ts';
	import AccountForm from '#lib/components/AccountForm.svelte';
	import Alert from '#lib/components/Alert.svelte';
	import BottomSheet from '#lib/components/BottomSheet.svelte';
	import Button from '#lib/components/Button.svelte';
	import CurrencySettings from '#lib/components/CurrencySettings.svelte';
	import Segmented from '#lib/components/Segmented.svelte';
	import { t } from '#lib/i18n/index.ts';
	import { getListView, setListView, type ListView } from '#lib/list-view.ts';
	import { isAndroidApp, getServer } from '#lib/server-address.ts';
	import { endSession } from '#lib/session.ts';
	import { closeSheet, openSheet } from '#lib/sheet.ts';
	import { applyTheme, type Theme } from '#lib/theme.ts';
	import { toast } from '#lib/toast.svelte.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const id = $props.id();
	const themes: Theme[] = ['system', 'light', 'dark'];
	let theme = $derived(data.settings.theme.value);
	let format = $derived(data.settings.value_format.value);
	const listViews: ListView[] = ['cards', 'table'];
	let listView = $state(getListView());
	let failure = $state('');

	const accountForms = ['username', 'password', 'deleteAccount'] as const;
	let accountForm = $derived(accountForms.find((kind) => kind === page.state.sheet));
	const accountTitles = {
		username: t.settings.changeUsername,
		password: t.settings.changePassword,
		deleteAccount: t.settings.deleteAccount
	};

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

	async function changeFormat(choice: ValueFormat) {
		const previous = format;
		failure = '';
		format = choice;
		try {
			await api.setSetting('value_format', choice);
			await invalidate('app:settings');
			toast.show(t.common.saved);
		} catch (error) {
			format = previous;
			failure = errorMessage(error);
		}
	}

	async function accountChanged() {
		if (accountForm === 'deleteAccount') return endSession();
		toast.show(t.common.saved);
		await closeSheet();
		await invalidate('app:settings');
	}
</script>

<svelte:head><title>{t.settings.title} · {t.appName}</title></svelte:head>

<h1 class="py-2">{t.settings.title}</h1>

{#if failure}<Alert message={failure} />{/if}

<a href={resolve('categories')} class="flex min-h-16 items-center gap-3 surface p-4">
	<span class="min-w-0 flex-1">
		<span class="block font-semibold">{t.categories.title}</span>
		<span class="block text-caption text-muted">{t.settings.categoriesText}</span>
	</span>
	<ChevronRight size={20} class="shrink-0 text-muted" aria-hidden="true" />
</a>

<CurrencySettings currencies={data.currencies} main={data.settings.default_currency.value} />

<section class="flex flex-col gap-3 surface p-4">
	<label for="{id}-format" class="font-semibold">{t.settings.numberFormat}</label>
	<select
		id="{id}-format"
		class="select h-12 w-full text-base"
		bind:value={() => format, (choice: ValueFormat) => void changeFormat(choice)}
	>
		{#each data.settings.value_format.options as { value, caption } (value)}
			<option {value}>{caption}</option>
		{/each}
	</select>
</section>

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

{#if isAndroidApp}
	<a href={resolve('server')} class="flex min-h-16 items-center gap-3 surface p-4">
		<span class="min-w-0 flex-1">
			<span class="block font-semibold">{t.server.change}</span>
			<span class="block text-caption break-words text-muted">{getServer()}</span>
		</span>
		<ChevronRight size={20} class="shrink-0 text-muted" aria-hidden="true" />
	</a>
{/if}

<section class="flex flex-col gap-3 surface p-4">
	<h2 class="font-semibold">{t.settings.account}</h2>
	<p class="break-words text-muted">{t.settings.loggedInAs(data.user.username)}</p>
	<ul class="divide-y divide-base-300">
		{#each accountForms as kind (kind)}
			<li>
				<button
					type="button"
					class={[
						'flex min-h-12 w-full items-center justify-between text-left',
						kind === 'deleteAccount' && 'text-error'
					]}
					onclick={() => openSheet(kind)}
				>
					{accountTitles[kind]}
					<ChevronRight size={18} class="shrink-0 text-muted" aria-hidden="true" />
				</button>
			</li>
		{/each}
	</ul>
	<Button variant="secondary" onclick={() => endSession()}>{t.settings.logout}</Button>
</section>

<BottomSheet
	open={!!accountForm}
	title={accountForm ? accountTitles[accountForm] : ''}
	onclose={closeSheet}
>
	{#if accountForm}
		{#key accountForm}
			<AccountForm kind={accountForm} username={data.user.username} ondone={accountChanged} />
		{/key}
	{/if}
</BottomSheet>
