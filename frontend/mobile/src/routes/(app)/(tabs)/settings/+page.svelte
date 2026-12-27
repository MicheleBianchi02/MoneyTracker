<!-- Phase 5 adds currencies, number format and account changes. -->
<script lang="ts">
	import { errorMessage } from '@moneytracker/core';
	import { invalidate } from '$app/navigation';
	import { api } from '#lib/api.ts';
	import Alert from '#lib/components/Alert.svelte';
	import Button from '#lib/components/Button.svelte';
	import { t } from '#lib/i18n/index.ts';
	import { endSession } from '#lib/session.ts';
	import { applyTheme, type Theme } from '#lib/theme.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const themes: Theme[] = ['system', 'light', 'dark'];
	let theme = $derived(data.settings.theme.value);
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

<fieldset class="surface p-4">
	<legend class="float-left mb-3 font-semibold">{t.settings.theme}</legend>
	<div class="clear-both grid grid-cols-3 gap-1 rounded-field bg-base-200 p-1">
		{#each themes as choice (choice)}
			<label
				class="grid h-12 cursor-pointer place-items-center rounded-field text-muted has-checked:bg-primary has-checked:font-semibold has-checked:text-primary-content has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary"
			>
				<input
					type="radio"
					name="theme"
					class="sr-only"
					value={choice}
					checked={theme === choice}
					onchange={() => changeTheme(choice)}
				/>
				{t.settings.themes[choice]}
			</label>
		{/each}
	</div>
</fieldset>

<section class="flex flex-col gap-3 surface p-4">
	<h2 class="font-semibold">{t.settings.account}</h2>
	<p class="break-words text-muted">{t.settings.loggedInAs(data.user.username)}</p>
	<Button variant="secondary" onclick={() => endSession()}>{t.settings.logout}</Button>
</section>
