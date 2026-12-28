<!-- First-time setup. Each step is saved at once, so it can be continued later. -->
<script lang="ts">
	import { goto, invalidate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { api } from '#lib/api.ts';
	import Alert from '#lib/components/Alert.svelte';
	import Button from '#lib/components/Button.svelte';
	import YearSetup from '#lib/components/YearSetup.svelte';
	import { errorText } from '#lib/errors.ts';
	import { t } from '#lib/i18n/index.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const id = $props.id();
	let step = $derived(data.available ? 1 : 2);
	let code = $derived(data.settings.default_currency.value);
	let saving = $state(false);
	let failure = $state('');

	// On the very first start the backend is still downloading the list. Without it, no
	// currency can be added.
	let preparing = $derived(data.available?.length === 0);
	$effect(() => {
		if (!preparing) return;
		const timer = setInterval(() => void invalidate('app:available'), 1000);
		return () => clearInterval(timer);
	});

	const finish = () => goto(resolve(''), { replace: true });

	async function saveCurrency(event: SubmitEvent) {
		event.preventDefault();
		if (saving) return;
		saving = true;
		failure = '';
		try {
			// In this order: only a currency of the list can be the main one.
			if (!data.currencies.some((currency) => currency.code === code)) await api.addCurrency(code);
			await api.setSetting('default_currency', code);
			await invalidate('app:settings');
		} catch (error) {
			failure = errorText(error);
		} finally {
			saving = false;
		}
	}
</script>

<svelte:head><title>{t.setup.title} · {t.appName}</title></svelte:head>

<main class="mx-auto flex min-h-dvh max-w-lg animate-page flex-col justify-center gap-4 px-4 py-10">
	<header class="px-1 pb-2">
		<p class="text-caption font-medium text-muted">{t.setup.step(step, 2)}</p>
		<h1>{step === 1 ? t.setup.currencyTitle : t.setup.categoriesTitle}</h1>
		<p class="mt-1 text-muted">{step === 1 ? t.setup.currencyText : t.setup.categoriesText}</p>
	</header>

	{#if preparing}
		<div role="status" class="flex items-center gap-4 surface p-5">
			<span class="loading shrink-0 loading-spinner text-primary" aria-hidden="true"></span>
			<div>
				<p class="font-semibold">{t.setup.preparing}</p>
				<p class="text-muted">{t.setup.preparingText}</p>
			</div>
		</div>
	{:else if data.available}
		<form class="flex flex-col gap-4 surface p-5" onsubmit={saveCurrency}>
			<div>
				<label for="{id}-currency" class="mb-1 block text-caption font-medium">
					{t.settings.mainCurrency}
				</label>
				<select id="{id}-currency" class="select h-9 w-full text-sm" bind:value={code}>
					{#each data.available as currency (currency.code)}
						<option value={currency.code}>{currency.code} · {currency.name}</option>
					{/each}
				</select>
			</div>
			{#if failure}<Alert message={failure} />{/if}
			<Button type="submit" loading={saving}>{t.setup.next}</Button>
		</form>
	{:else}
		<section class="surface p-5"><YearSetup year={data.year} onsaved={finish} /></section>
		<button type="button" class="min-h-9 rounded-field font-medium text-primary" onclick={finish}>
			{t.setup.skip}
		</button>
	{/if}
</main>
