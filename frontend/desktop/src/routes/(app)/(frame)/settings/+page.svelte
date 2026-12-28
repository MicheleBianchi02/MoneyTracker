<script lang="ts">
	import type { SettingName, SettingValues, ValueFormat } from '@moneytracker/core';
	import AArrowDown from '@lucide/svelte/icons/a-arrow-down';
	import AArrowUp from '@lucide/svelte/icons/a-arrow-up';
	import { onDestroy } from 'svelte';
	import { invalidate } from '$app/navigation';
	import { api } from '#lib/api.ts';
	import AccountForm from '#lib/components/AccountForm.svelte';
	import Alert from '#lib/components/Alert.svelte';
	import Button from '#lib/components/Button.svelte';
	import CurrencySettings from '#lib/components/CurrencySettings.svelte';
	import Dialog from '#lib/components/Dialog.svelte';
	import IconButton from '#lib/components/IconButton.svelte';
	import Segmented from '#lib/components/Segmented.svelte';
	import { errorText } from '#lib/errors.ts';
	import { t } from '#lib/i18n/index.ts';
	import { getListView, setListView, type ListView } from '#lib/list-view.ts';
	import { endSession } from '#lib/session.ts';
	import {
		applyFontSize,
		applyTheme,
		FONT_SIZES,
		fontPercent,
		limitFontSize,
		type Theme
	} from '#lib/theme.ts';
	import { toast } from '#lib/toast.svelte.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const id = $props.id();
	const SAVE_DELAY = 500;
	const themes: Theme[] = ['system', 'light', 'dark'];
	const listViews: ListView[] = ['cards', 'tables'];

	let theme = $derived(data.settings.theme.value);
	let format = $derived(data.settings.value_format.value);
	let fontSize = $derived(limitFontSize(data.settings.font_size.value));
	let listView = $state(getListView());
	let failure = $state('');

	/** Shows a choice at once, saves it, and takes it back if that fails. */
	async function save<Name extends SettingName>(
		name: Name,
		value: SettingValues[Name],
		show: (value: SettingValues[Name]) => void
	) {
		const saved = data.settings[name].value;
		failure = '';
		show(value);
		try {
			await api.setSetting(name, value);
			await invalidate('app:settings');
		} catch (error) {
			show(saved);
			failure = errorText(error);
		}
	}

	function showTheme(value: Theme) {
		theme = value;
		applyTheme(value);
	}
	function showFontSize(value: number) {
		fontSize = limitFontSize(value);
		applyFontSize(fontSize);
	}

	// Several quick steps are saved once.
	let saveFontSize: (() => void) | undefined;
	let timer: ReturnType<typeof setTimeout> | undefined;
	function changeFontSize(step: number) {
		showFontSize(fontSize + step);
		clearTimeout(timer);
		saveFontSize = () => {
			clearTimeout(timer);
			saveFontSize = undefined;
			void save('font_size', fontSize, showFontSize);
		};
		timer = setTimeout(saveFontSize, SAVE_DELAY);
	}
	onDestroy(() => saveFontSize?.());

	type AccountKind = 'username' | 'password' | 'deleteAccount';
	const accountTitles: Record<AccountKind, string> = {
		username: t.settings.changeUsername,
		password: t.settings.changePassword,
		deleteAccount: t.settings.deleteAccount
	};
	let accountForm = $state<AccountKind>();

	async function accountChanged() {
		if (accountForm === 'deleteAccount') return endSession();
		accountForm = undefined;
		toast.show(t.common.saved);
		await invalidate('app:settings');
	}
</script>

<svelte:head><title>{t.settings.title} · {t.appName}</title></svelte:head>

<h1 class="pt-5 pb-4">{t.settings.title}</h1>

<div class="@container">
	{#if failure}<div class="mb-4"><Alert message={failure} /></div>{/if}
	<div class="grid items-start gap-4 @2xl:grid-cols-2">
		<section class="flex flex-col gap-5 surface p-5">
			<h2 class="text-base font-semibold">{t.settings.appearance}</h2>
			<div>
				<p class="mb-1.5 text-caption font-medium" aria-hidden="true">{t.settings.theme}</p>
				<Segmented
					name="theme"
					label={t.settings.theme}
					options={themes.map((value) => ({ value, label: t.settings.themes[value] }))}
					value={theme}
					onchange={(value: Theme) => save('theme', value, showTheme)}
				/>
			</div>
			<div role="group" aria-label={t.settings.fontSize}>
				<p class="mb-1.5 text-caption font-medium" aria-hidden="true">{t.settings.fontSize}</p>
				<div class="flex items-center gap-2">
					<IconButton
						icon={AArrowDown}
						label={t.settings.smaller}
						disabled={fontSize <= FONT_SIZES.min}
						onclick={() => changeFontSize(-1)}
					/>
					<output class="w-12 text-center font-medium tabular-nums">{fontPercent(fontSize)}</output>
					<IconButton
						icon={AArrowUp}
						label={t.settings.larger}
						disabled={fontSize >= FONT_SIZES.max}
						onclick={() => changeFontSize(1)}
					/>
				</div>
			</div>
			<div>
				<label for="{id}-format" class="mb-1.5 block text-caption font-medium">
					{t.settings.numberFormat}
				</label>
				<select
					id="{id}-format"
					class="select h-9 w-full max-w-72 text-sm"
					bind:value={
						() => format,
						(value: ValueFormat) => void save('value_format', value, (shown) => (format = shown))
					}
				>
					{#each data.settings.value_format.options as { value, caption } (value)}
						<option {value}>{caption}</option>
					{/each}
				</select>
			</div>
			<div>
				<p class="mb-1.5 text-caption font-medium" aria-hidden="true">{t.settings.listView}</p>
				<Segmented
					name="list-view"
					label={t.settings.listView}
					options={listViews.map((value) => ({ value, label: t.settings.listViews[value] }))}
					value={listView}
					onchange={(value: ListView) => {
						listView = value;
						setListView(value);
					}}
				/>
				<p class="mt-1.5 text-caption text-muted">
					{t.settings.listViewHints[listView]}
					{t.settings.listViewNote}
				</p>
			</div>
		</section>

		<CurrencySettings currencies={data.currencies} main={data.settings.default_currency.value} />

		<section class="flex flex-col gap-4 surface p-5">
			<div>
				<h2 class="text-base font-semibold">{t.settings.account}</h2>
				<p class="break-words text-muted">{t.settings.loggedInAs(data.user.username)}</p>
			</div>
			<div class="flex flex-wrap gap-2">
				<Button variant="secondary" onclick={() => (accountForm = 'username')}>
					{accountTitles.username}
				</Button>
				<Button variant="secondary" onclick={() => (accountForm = 'password')}>
					{accountTitles.password}
				</Button>
				<Button variant="ghost" onclick={() => (accountForm = 'deleteAccount')}>
					<span class="text-error">{accountTitles.deleteAccount}</span>
				</Button>
			</div>
		</section>
	</div>
</div>

<Dialog
	open={!!accountForm}
	title={accountForm ? accountTitles[accountForm] : ''}
	onclose={() => (accountForm = undefined)}
>
	{#if accountForm}
		<AccountForm kind={accountForm} username={data.user.username} ondone={accountChanged} />
	{/if}
</Dialog>
