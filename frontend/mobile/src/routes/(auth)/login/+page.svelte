<script lang="ts">
	import { errorMessage } from '@moneytracker/core';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { api } from '#lib/api.ts';
	import Alert from '#lib/components/Alert.svelte';
	import Button from '#lib/components/Button.svelte';
	import TextField from '#lib/components/TextField.svelte';
	import { t } from '#lib/i18n/index.ts';
	import { startSession } from '#lib/session.ts';

	let username = $state('');
	let password = $state('');
	let usernameInput = $state<HTMLInputElement>();
	let passwordInput = $state<HTMLInputElement>();
	let errors = $state<{ username?: string; password?: string }>({});
	let failure = $state(page.url.searchParams.has('expired') ? t.auth.sessionExpired : '');
	let loading = $state(false);

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		if (loading) return;
		// Phone keyboards add a space after a suggested word.
		username = username.trim();
		failure = '';
		errors = {
			username: username ? undefined : t.auth.usernameRequired,
			password: password ? undefined : t.auth.passwordRequired
		};
		if (errors.username) return usernameInput?.focus();
		if (errors.password) return passwordInput?.focus();

		loading = true;
		try {
			startSession(await api.login(username, password));
			await goto(resolve(''), { replace: true });
		} catch (error) {
			failure = errorMessage(error, 'login');
		} finally {
			loading = false;
		}
	}
</script>

<svelte:head><title>{t.auth.login} · {t.appName}</title></svelte:head>

<form class="flex flex-col gap-4 surface p-4" onsubmit={submit} novalidate>
	<h1>{t.auth.loginTitle}</h1>
	{#if failure}<Alert message={failure} />{/if}
	<TextField
		label={t.auth.username}
		name="username"
		autocomplete="username"
		autocapitalize="none"
		spellcheck="false"
		error={errors.username}
		bind:value={username}
		bind:input={usernameInput}
	/>
	<TextField
		label={t.auth.password}
		name="password"
		type="password"
		autocomplete="current-password"
		error={errors.password}
		bind:value={password}
		bind:input={passwordInput}
	/>
	<Button type="submit" {loading}>{t.auth.login}</Button>
</form>

<p class="text-center text-muted">
	{t.auth.noAccount}
	<a class="inline-block p-3 font-medium text-primary" href={resolve('signup')}>
		{t.auth.goToSignup}
	</a>
</p>
