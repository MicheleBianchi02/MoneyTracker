<!-- Adds a transaction, or edits the given one. -->
<script lang="ts">
	import {
		amountToInput,
		errorMessage,
		formatAmount,
		groupCategories,
		parseAmount,
		toIsoDate,
		type CategoryGroups,
		type Transaction,
		type TransactionType
	} from '@moneytracker/core';
	import { onMount, untrack, type Snippet } from 'svelte';
	import { page } from '$app/state';
	import { api } from '#lib/api.ts';
	import type { CategoryTarget } from '#lib/category-target.ts';
	import { t } from '#lib/i18n/index.ts';
	import { getLastCurrency, setLastCurrency } from '#lib/last-currency.ts';
	import { toast } from '#lib/toast.svelte.ts';
	import { closeSheet, openSheet } from '#lib/sheet.ts';
	import Alert from './Alert.svelte';
	import BottomSheet from './BottomSheet.svelte';
	import Button from './Button.svelte';
	import CategoryForm from './CategoryForm.svelte';
	import CategoryPicker from './CategoryPicker.svelte';
	import ErrorState from './ErrorState.svelte';
	import FormScreen from './FormScreen.svelte';
	import Segmented from './Segmented.svelte';
	import Skeleton from './Skeleton.svelte';
	import TextField from './TextField.svelte';
	import YearSetup from './YearSetup.svelte';

	type Props = { transaction?: Transaction; onclose: () => void; action?: Snippet };

	let { transaction, onclose, action }: Props = $props();

	const MIN_DATE = '1900-01-01';
	const MAX_DATE = '2100-12-31';
	const id = $props.id();

	// The form keeps its own copy of everything: nothing the user types may be lost
	// because the app refreshes its data.
	const original = untrack(() => transaction);
	const format = page.data.settings?.value_format.value ?? 'comma_dot';
	const defaultCurrency = page.data.settings?.default_currency.value ?? 'EUR';
	const multiCurrency = page.data.settings?.multi_currency_active.value ?? true;
	const userCurrencies = (page.data.currencies ?? []).map(({ code }) => code);

	function initialCurrency() {
		if (original) return original.currency;
		const last = getLastCurrency();
		return multiCurrency && last && userCurrencies.includes(last) ? last : defaultCurrency;
	}

	const originalAmount = original ? amountToInput(original.value, format) : '';
	const startCurrency = initialCurrency();
	// Also the transaction's own currency, which the user may have removed since.
	const currencies = [...new Set([...(multiCurrency ? userCurrencies : []), startCurrency])];
	if (!currencies.includes(defaultCurrency)) currencies.push(defaultCurrency);

	let type = $state<TransactionType>(original?.tr_type ?? 'expense');
	let amountText = $state(originalAmount);
	let currency = $state(startCurrency);
	let primary = $state<string | null>(original?.primary ?? null);
	let secondary = $state<string | null>(original?.secondary ?? null);
	let name = $state(original?.name ?? '');
	let date = $state(original?.tr_date ?? toIsoDate(new Date()));
	let description = $state(original?.description ?? '');

	let amountInput = $state<HTMLInputElement>();
	let dateInput = $state<HTMLInputElement>();
	let categoryArea = $state<HTMLElement>();

	let submitted = $state(false);
	let saving = $state(false);
	let failure = $state('');

	// An amount that wasn't touched is sent back exactly, even with more than two decimals.
	let value = $derived(
		original && original.value > 0 && amountText === originalAmount
			? original.value
			: parseAmount(amountText)
	);
	let validDate = $derived(date >= MIN_DATE && date <= MAX_DATE);
	let year = $derived(validDate ? Number(date.slice(0, 4)) : null);
	let defaultName = $derived(secondary ?? primary ?? '');
	let title = $derived(
		original
			? { expense: t.form.editExpense, income: t.form.editIncome }[type]
			: { expense: t.form.newExpense, income: t.form.newIncome }[type]
	);

	// Categories belong to a year, so they follow the date of the transaction.
	let categories = $state.raw<{ year: number; groups: CategoryGroups }>();
	let categoriesFailure = $state('');
	let categoryNotice = $state('');
	let choices = $derived(categories?.groups[type] ?? []);
	let newCategory = $state.raw<CategoryTarget>();

	async function loadCategories(wanted: number) {
		categoriesFailure = '';
		try {
			const groups = groupCategories(await api.listCategories(wanted));
			if (wanted !== year) return; // the date changed again meanwhile
			categories = { year: wanted, groups };
			keepChoice(wanted);
		} catch (error) {
			if (wanted === year) categoriesFailure = errorMessage(error);
		}
	}

	/** Keeps the category if the year has one with the same name, or says why not. */
	function keepChoice(wanted: number) {
		categoryNotice = '';
		if (primary === null) return;
		const match = choices.find((category) => category.name === primary);
		if (!match) {
			categoryNotice = t.form.categoryMissing(primary, wanted);
			primary = secondary = null;
		} else if (secondary !== null && !match.secondaries.some((item) => item.name === secondary)) {
			categoryNotice = t.form.subcategoryMissing(secondary, wanted);
			secondary = null;
		}
	}

	/** Without leaving the form, where what was typed would be lost. */
	function addCategory(parent?: string) {
		const siblings = parent
			? (choices.find((category) => category.name === parent)?.secondaries ?? [])
			: choices;
		newCategory = { type, parent, siblings: siblings.map(({ name }) => name) };
		return openSheet('category');
	}

	async function categoryAdded(name: string | null) {
		const parent = newCategory?.parent;
		await closeSheet();
		if (year !== null) await loadCategories(year);
		const match = choices.find((category) => category.name === (parent ?? name));
		if (!match) return; // loading failed: the form says so
		primary = match.name;
		secondary = parent === undefined ? null : name;
	}

	$effect(() => {
		if (year !== null) void untrack(() => loadCategories(year));
	});

	onMount(() => {
		if (!original) amountInput?.focus();
	});

	function changeType(choice: TransactionType) {
		type = choice;
		primary = secondary = null;
		categoryNotice = '';
	}

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		if (saving) return; // a double tap must not save twice
		submitted = true;
		failure = '';
		if (value === null) return amountInput?.focus();
		if (primary === null) {
			categoryArea?.scrollIntoView({ block: 'center' });
			return categoryArea?.querySelector('input')?.focus({ preventScroll: true });
		}
		if (!validDate) return dateInput?.focus();

		saving = true;
		const fields = {
			tr_date: date,
			tr_type: type,
			primary,
			secondary,
			name: name.trim() || defaultName,
			value,
			currency,
			description
		};
		try {
			if (original) await api.updateTransaction(original.id, fields);
			else {
				await api.addTransaction(fields);
				setLastCurrency(currency);
			}
		} catch (error) {
			failure = errorMessage(error, 'saveTransaction');
			saving = false;
			return;
		}
		// saving stays true: the form is about to close.
		toast.show(t.common.saved);
		onclose();
	}
</script>

<svelte:head><title>{title} · {t.appName}</title></svelte:head>

<FormScreen {title} {onclose} {action}>
	<form class="flex flex-1 flex-col gap-3" onsubmit={submit} novalidate>
		<fieldset disabled={saving} class="contents">
			<Segmented
				name="{id}-type"
				label={t.form.type}
				options={[
					{ value: 'expense', label: t.form.types.expense },
					{ value: 'income', label: t.form.types.income }
				]}
				value={type}
				onchange={changeType}
			/>

			<div class="surface p-4">
				<label for="{id}-amount" class="text-caption font-medium">{t.form.amount}</label>
				<div class="flex flex-wrap items-center gap-2">
					<input
						id="{id}-amount"
						bind:this={amountInput}
						bind:value={amountText}
						class="h-14 min-w-0 flex-1 basis-36 border-b-2 border-transparent bg-transparent text-[min(2.25rem,13vw)] font-bold tabular-nums outline-none placeholder:text-muted focus:border-primary"
						inputmode="decimal"
						autocomplete="off"
						placeholder={amountToInput(0, format)}
						aria-invalid={submitted && value === null ? true : undefined}
						aria-describedby="{id}-amount-note"
					/>
					{#if currencies.length > 1}
						<select
							bind:value={currency}
							aria-label={t.form.currency}
							class="select h-12 w-24 shrink-0 text-base font-semibold"
						>
							{#each currencies as code (code)}<option value={code}>{code}</option>{/each}
						</select>
					{:else}
						<span class="shrink-0 font-semibold text-muted">{currency}</span>
					{/if}
				</div>
				<!-- "1.234" could be read in two ways: show what was understood. -->
				<p
					id="{id}-amount-note"
					class={[
						'min-h-5 text-caption tabular-nums',
						submitted && value === null ? 'text-error' : 'text-muted'
					]}
				>
					{#if value !== null}
						= {formatAmount(value, format)} {currency}
					{:else if submitted}
						{t.form.amountInvalid}
					{/if}
				</p>
			</div>

			<div class="flex flex-col gap-4 surface p-4" bind:this={categoryArea}>
				{#if categoryNotice}<p role="status" class="text-warning">{categoryNotice}</p>{/if}
				{#if categoriesFailure}
					<ErrorState
						message={categoriesFailure}
						onretry={() => year !== null && loadCategories(year)}
					/>
				{:else if !categories || (year !== null && categories.year !== year)}
					<div role="status" aria-label={t.common.loading}>
						<Skeleton class="h-28 rounded-field" />
					</div>
				{:else if categories.groups.expense.length + categories.groups.income.length === 0}
					{#key categories.year}
						<YearSetup
							year={categories.year}
							onsaved={() => (year === null ? undefined : loadCategories(year))}
						/>
					{/key}
				{:else}
					<CategoryPicker
						label={categories.year === new Date().getFullYear()
							? t.form.category
							: t.form.categoryOf(categories.year)}
						categories={choices}
						error={submitted && primary === null ? t.form.categoryRequired : undefined}
						onadd={addCategory}
						bind:primary
						bind:secondary
					/>
				{/if}
			</div>

			<div class="flex flex-col gap-4 surface p-4">
				<TextField
					label={t.form.name}
					placeholder={defaultName || t.form.optional}
					autocomplete="off"
					bind:value={name}
				/>
				<TextField
					label={t.form.date}
					type="date"
					min={MIN_DATE}
					max={MAX_DATE}
					error={submitted && !validDate ? t.form.dateInvalid : undefined}
					bind:value={date}
					bind:input={dateInput}
				/>
				<div>
					<label for="{id}-notes" class="mb-1 block text-caption font-medium">{t.form.notes}</label>
					<textarea
						id="{id}-notes"
						bind:value={description}
						rows="2"
						placeholder={t.form.optional}
						class="textarea w-full text-base focus:[--input-color:var(--color-primary)]"></textarea>
				</div>
			</div>
		</fieldset>

		<div
			class="sticky bottom-0 -mx-4 mt-auto flex flex-col gap-3 bg-base-200 p-4 pb-[calc(env(safe-area-inset-bottom)+1rem)]"
		>
			{#if failure}<Alert message={failure} />{/if}
			<Button type="submit" loading={saving}>{t.common.save}</Button>
		</div>
	</form>
</FormScreen>

<BottomSheet
	open={page.state.sheet === 'category' && !!newCategory}
	title={newCategory?.parent
		? t.categories.addSubTo(newCategory.parent)
		: t.categories.addTo[newCategory?.type ?? type]}
	onclose={closeSheet}
>
	{#if page.state.sheet === 'category' && newCategory && year !== null}
		<CategoryForm {year} target={newCategory} ondone={categoryAdded} />
	{/if}
</BottomSheet>
