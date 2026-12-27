<!-- Temporary page that proves the foundation works. Phase 1 replaces it. -->
<script lang="ts">
	import { formatAmount } from '@moneytracker/core';
	import Wallet from '@lucide/svelte/icons/wallet';
	import Button from '#lib/components/Button.svelte';

	let status = $state('Not checked');

	async function checkBackend() {
		status = 'Checking…';
		try {
			const response = await fetch('/api/openapi.json');
			status = response.ok ? 'Backend reachable' : `Backend error ${response.status}`;
		} catch {
			status = 'Backend not reachable';
		}
	}
</script>

<main class="flex flex-col items-start gap-4 p-4">
	<h1 class="flex items-center gap-2 text-2xl font-semibold"><Wallet /> MoneyTracker</h1>
	<p>Amount from core: {formatAmount(1234.5, 'dot_comma')} €</p>
	<Button onclick={checkBackend}>Check backend</Button>
	<p role="status">{status}</p>
</main>
