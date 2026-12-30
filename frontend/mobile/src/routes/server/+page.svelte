<!-- Only in the Android app: the first screen, and later the way to another server. -->
<script lang="ts">
	import { checkServer, errorMessage, parseServerAddress } from '@moneytracker/core';
	import { resolve } from '$app/paths';
	import Alert from '#lib/components/Alert.svelte';
	import Button from '#lib/components/Button.svelte';
	import LogoScreen from '#lib/components/LogoScreen.svelte';
	import TextField from '#lib/components/TextField.svelte';
	import { t } from '#lib/i18n/index.ts';
	import { createLeave } from '#lib/leave.ts';
	import { getServer, setServer } from '#lib/server-address.ts';
	import { forgetSession, getToken } from '#lib/session.ts';

	const current = getServer();
	const leave = createLeave('');

	let typed = $state(current ?? '');
	let input = $state<HTMLInputElement>();
	let invalid = $state('');
	let failure = $state('');
	let loading = $state(false);

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		if (loading) return;
		failure = '';
		const result = parseServerAddress(typed);
		if ('problem' in result) {
			invalid = typed.trim() ? t.server[result.problem] : t.server.required;
			return input?.focus();
		}
		invalid = '';
		loading = true;
		try {
			await checkServer(result.address);
		} catch (error) {
			failure = errorMessage(error);
			loading = false;
			return;
		}
		// The login of one server must never be sent to another.
		if (result.address !== current) forgetSession();
		setServer(result.address);
		// Starts again: nothing of the previous server stays in memory.
		location.replace(resolve(''));
	}
</script>

<svelte:head><title>{t.server.title} · {t.appName}</title></svelte:head>

<LogoScreen>
	<form class="flex flex-col gap-4 surface p-4" onsubmit={submit} novalidate>
		<h1>{t.server.title}</h1>
		<p class="text-muted">{getToken() ? t.server.changeNote : t.server.text}</p>
		{#if failure}
			<Alert message={failure} />
			<p class="text-muted">{t.server.vpn}</p>
		{/if}
		<TextField
			label={t.server.address}
			name="server"
			inputmode="url"
			autocomplete="url"
			autocapitalize="none"
			spellcheck="false"
			hint={t.server.hint}
			error={invalid}
			bind:value={typed}
			bind:input
		/>
		<Button type="submit" {loading}>{failure ? t.common.retry : t.server.connect}</Button>
		{#if current}
			<Button variant="secondary" disabled={loading} onclick={leave}>{t.common.cancel}</Button>
		{/if}
	</form>
</LogoScreen>
