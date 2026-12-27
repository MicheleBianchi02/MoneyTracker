<!-- Temporary page that proves core works against the backend. Phase 2 replaces it. -->
<script lang="ts">
	import {
		createApi,
		createClient,
		errorMessage,
		formatAmount,
		monthRange,
		type Balance
	} from '@moneytracker/core';
	import Button from '#lib/components/Button.svelte';

	let token: string | null = null;
	const api = createApi(
		createClient({
			baseUrl: '/api',
			getToken: () => token,
			onUnauthorized: () => (token = null)
		})
	);

	let username = $state('');
	let password = $state('');
	let loading = $state(false);
	let error = $state('');
	let result = $state<{ balance: Balance; show: (value: number) => string }>();

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		loading = true;
		error = '';
		result = undefined;
		try {
			token = null;
			token = await api.login(username, password);
			const settings = await api.getSettings();
			const currency = settings.default_currency.value;
			const today = new Date();
			result = {
				balance: await api.getBalance(
					currency,
					monthRange(today.getFullYear(), today.getMonth() + 1)
				),
				show: (value) =>
					`${value < 0 ? '−' : '+'} ${formatAmount(value, settings.value_format.value)} ${currency}`
			};
		} catch (cause) {
			error = errorMessage(cause, token ? undefined : 'login');
		} finally {
			loading = false;
		}
	}
</script>

<main class="flex flex-col gap-4 p-4">
	<h1 class="text-2xl font-semibold">MoneyTracker</h1>
	<form class="flex flex-col gap-3" onsubmit={submit}>
		<label class="flex flex-col gap-1">
			Username
			<input class="input w-full" bind:value={username} autocomplete="username" required />
		</label>
		<label class="flex flex-col gap-1">
			Password
			<input
				class="input w-full"
				type="password"
				bind:value={password}
				autocomplete="current-password"
				required
			/>
		</label>
		<Button type="submit" disabled={loading}>{loading ? 'Loading…' : 'Show balance'}</Button>
	</form>
	{#if error}<p role="alert">{error}</p>{/if}
	{#if result}
		<dl>
			<dt>Balance this month</dt>
			<dd class="text-3xl font-bold">
				{result.show(result.balance.tot_income - result.balance.tot_expense)}
			</dd>
			<dt>Income</dt>
			<dd>{result.show(result.balance.tot_income)}</dd>
			<dt>Expenses</dt>
			<dd>{result.show(-result.balance.tot_expense)}</dd>
		</dl>
	{/if}
</main>
