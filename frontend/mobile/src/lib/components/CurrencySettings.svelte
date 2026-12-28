<!-- The main currency and the list of the others. Every change is saved at once. -->
<script lang="ts">
	import { errorMessage, type Currency } from '@moneytracker/core';
	import X from '@lucide/svelte/icons/x';
	import { invalidate } from '$app/navigation';
	import { api } from '#lib/api.ts';
	import { t } from '#lib/i18n/index.ts';
	import { toast } from '#lib/toast.svelte.ts';
	import Alert from './Alert.svelte';

	let { currencies, main }: { currencies: Currency[]; main: string } = $props();

	const id = $props.id();
	let available = $state.raw<Currency[]>([]);
	let toAdd = $state('');
	let working = $state(false);
	let failure = $state('');

	// The main one can't be removed, so there is always at least one.
	let others = $derived(currencies.filter(({ code }) => code !== main));
	let addable = $derived(
		available.filter(({ code }) => !currencies.some((currency) => currency.code === code))
	);

	$effect(() => {
		api.listAvailableCurrencies().then(
			(list) => (available = list),
			(error) => (failure = errorMessage(error))
		);
	});

	async function run(action: () => Promise<void>, message: string) {
		if (working) return;
		working = true;
		failure = '';
		try {
			await action();
			toast.show(message);
		} catch (error) {
			failure = errorMessage(error);
		}
		// Also after an error, so the screen shows what is really saved.
		await invalidate('app:settings');
		working = false;
	}
</script>

<section class="flex flex-col gap-4 surface p-4">
	<h2 class="font-semibold">{t.settings.currencies}</h2>
	{#if failure}<Alert message={failure} />{/if}
	<div>
		<label for="{id}-main" class="mb-1 block text-caption font-medium">
			{t.settings.mainCurrency}
		</label>
		<select
			id="{id}-main"
			class="select h-12 w-full text-base"
			disabled={working}
			value={main}
			onchange={({ currentTarget }) => {
				const code = currentTarget.value;
				void run(() => api.setSetting('default_currency', code), t.common.saved).then(
					() => (currentTarget.value = main)
				);
			}}
		>
			{#each currencies as { code, name } (code)}
				<option value={code}>{code} · {name}</option>
			{/each}
		</select>
	</div>

	{#if others.length > 0}
		<div>
			<p id="{id}-others" class="text-caption font-medium">{t.settings.otherCurrencies}</p>
			<ul aria-labelledby="{id}-others" class="divide-y divide-base-300">
				{#each others as { code, name } (code)}
					<li class="flex items-center">
						<span class="min-w-0 flex-1 break-words">{code} · {name}</span>
						<button
							type="button"
							aria-label={t.settings.removeCurrency(code)}
							disabled={working}
							class="-mr-3 grid size-[48px] shrink-0 place-items-center rounded-field text-muted"
							onclick={() => run(() => api.deleteCurrency(code), t.common.deleted)}
						>
							<X size={18} aria-hidden="true" />
						</button>
					</li>
				{/each}
			</ul>
			<p class="text-caption text-muted">{t.settings.removeCurrencyNote}</p>
		</div>
	{/if}

	{#if addable.length > 0}
		<div>
			<label for="{id}-add" class="mb-1 block text-caption font-medium">
				{t.settings.addCurrency}
			</label>
			<div class="flex flex-wrap gap-2">
				<select
					id="{id}-add"
					class="select h-12 min-w-0 flex-1 basis-36 text-base"
					bind:value={toAdd}
				>
					<option value="">{t.settings.chooseCurrency}</option>
					{#each addable as { code, name } (code)}
						<option value={code}>{code} · {name}</option>
					{/each}
				</select>
				<button
					type="button"
					class="btn h-12 shrink-0 text-base btn-secondary"
					disabled={working || !toAdd}
					onclick={async () => {
						await run(() => api.addCurrency(toAdd), t.common.saved);
						toAdd = '';
					}}
				>
					{t.settings.add}
				</button>
			</div>
		</div>
	{/if}
</section>
