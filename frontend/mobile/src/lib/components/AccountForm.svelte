<!-- Changes the username or the password, or deletes the account. Shown in a sheet. -->
<script lang="ts">
	import { errorMessage } from '@moneytracker/core';
	import { untrack } from 'svelte';
	import { api } from '#lib/api.ts';
	import { t } from '#lib/i18n/index.ts';
	import { isLongEnough, MIN_PASSWORD } from '#lib/password.ts';
	import Alert from './Alert.svelte';
	import Button from './Button.svelte';
	import TextField from './TextField.svelte';

	type Props = {
		kind: 'username' | 'password' | 'deleteAccount';
		username: string;
		ondone: () => unknown;
	};

	let { kind, username, ondone }: Props = $props();

	let newUsername = $state(untrack(() => username));
	let currentPassword = $state('');
	let newPassword = $state('');
	let submitted = $state(false);
	let working = $state(false);
	let failure = $state('');

	let usernameError = $derived(
		kind === 'username' && !newUsername.trim() ? t.auth.newUsernameRequired : undefined
	);
	let currentError = $derived(
		kind !== 'username' && !currentPassword ? t.auth.passwordRequired : undefined
	);
	let newError = $derived(
		kind === 'password' && !isLongEnough(newPassword)
			? t.auth.passwordTooShort(MIN_PASSWORD)
			: undefined
	);

	async function send() {
		const wanted = newUsername.trim();
		if (kind === 'password') await api.changePassword(currentPassword, newPassword);
		else if (kind === 'deleteAccount') await api.deleteAccount(currentPassword);
		// The server would say that the user's own name is taken.
		else if (wanted !== username) await api.changeUsername(wanted);
	}

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		submitted = true;
		if (working || usernameError || currentError || newError) return;
		working = true;
		failure = '';
		try {
			await send();
			await ondone();
		} catch (error) {
			failure = errorMessage(error, kind === 'username' ? undefined : 'confirmPassword');
		} finally {
			working = false;
		}
	}
</script>

<form class="mt-4 flex flex-col gap-4" onsubmit={submit} novalidate>
	{#if kind === 'deleteAccount'}<p class="text-muted">{t.settings.deleteAccountText}</p>{/if}
	{#if kind === 'username'}
		<TextField
			label={t.settings.newUsername}
			name="username"
			autocomplete="username"
			autocapitalize="none"
			spellcheck="false"
			error={submitted ? usernameError : undefined}
			bind:value={newUsername}
		/>
	{:else}
		<!-- Tells password managers whose password this is. -->
		<input type="text" name="username" autocomplete="username" value={username} hidden readonly />
		<TextField
			label={t.settings.currentPassword}
			name="current-password"
			type="password"
			autocomplete="current-password"
			error={submitted ? currentError : undefined}
			bind:value={currentPassword}
		/>
	{/if}
	{#if kind === 'password'}
		<TextField
			label={t.settings.newPassword}
			name="new-password"
			type="password"
			autocomplete="new-password"
			hint={t.auth.passwordHint(MIN_PASSWORD)}
			error={submitted ? newError : undefined}
			bind:value={newPassword}
		/>
	{/if}
	{#if failure}<Alert message={failure} />{/if}
	<Button type="submit" variant={kind === 'deleteAccount' ? 'danger' : 'primary'} loading={working}>
		{kind === 'deleteAccount' ? t.settings.deleteEverything : t.common.save}
	</Button>
</form>
