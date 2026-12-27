<script lang="ts">
	import { errorMessage } from '@moneytracker/core';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { api } from '#lib/api.ts';
	import Alert from '#lib/components/Alert.svelte';
	import Button from '#lib/components/Button.svelte';
	import TextField from '#lib/components/TextField.svelte';
	import { t } from '#lib/i18n/index.ts';
	import { isLongEnough, MIN_PASSWORD } from '#lib/password.ts';
	import { startSession } from '#lib/session.ts';

	let username = $state('');
	let password = $state('');
	let usernameInput = $state<HTMLInputElement>();
	let passwordInput = $state<HTMLInputElement>();
	let errors = $state<{ username?: string; password?: string }>({});
	let failure = $state('');
	let loading = $state(false);

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		if (loading) return;
		username = username.trim();
		failure = '';
		errors = {
			username: username ? undefined : t.auth.newUsernameRequired,
			password: isLongEnough(password) ? undefined : t.auth.passwordTooShort(MIN_PASSWORD)
		};
		if (errors.username) return usernameInput?.focus();
		if (errors.password) return passwordInput?.focus();

		loading = true;
		try {
			startSession(await api.signUp(username, password));
			await goto(resolve(''), { replace: true });
		} catch (error) {
			failure = errorMessage(error);
		} finally {
			loading = false;
		}
	}
</script>

<svelte:head><title>{t.auth.signup} · {t.appName}</title></svelte:head>

<form class="flex flex-col gap-4 surface p-4" onsubmit={submit} novalidate>
	<h1>{t.auth.signupTitle}</h1>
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
		autocomplete="new-password"
		hint={t.auth.passwordHint(MIN_PASSWORD)}
		error={errors.password}
		bind:value={password}
		bind:input={passwordInput}
	/>
	<Button type="submit" {loading}>{t.auth.signup}</Button>
</form>

<p class="text-center text-muted">
	{t.auth.haveAccount}
	<a class="inline-block p-3 font-medium text-primary" href={resolve('login')}>
		{t.auth.goToLogin}
	</a>
</p>
