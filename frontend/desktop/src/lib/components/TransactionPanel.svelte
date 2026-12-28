<!-- The side panel: adds a transaction, or edits the given one. -->
<script lang="ts">
	import {
		amountToInput,
		formatAmount,
		groupCategories,
		parseAmount,
		toIsoDate,
		type CategoryGroups,
		type Transaction,
		type TransactionType
	} from '@moneytracker/core';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import X from '@lucide/svelte/icons/x';
	import { onMount, tick, untrack } from 'svelte';
	import { invalidate } from '$app/navigation';
	import { page } from '$app/state';
	import { api } from '#lib/api.ts';
	import { categoryChanges } from '#lib/category-changes.svelte.ts';
	import type { CategoryTarget } from '#lib/category-target.ts';
	import { editor } from '#lib/editor.svelte.ts';
	import { errorText } from '#lib/errors.ts';
	import { t } from '#lib/i18n/index.ts';
	import { getLastCurrency, setLastCurrency } from '#lib/last-currency.ts';
	import { toast } from '#lib/toast.svelte.ts';
	import Alert from './Alert.svelte';
	import Button from './Button.svelte';
	import CategoryForm from './CategoryForm.svelte';
	import CategoryPicker from './CategoryPicker.svelte';
	import Dialog from './Dialog.svelte';
	import ErrorState from './ErrorState.svelte';
	import IconButton from './IconButton.svelte';
	import Segmented from './Segmented.svelte';
	import Skeleton from './Skeleton.svelte';
	import TextField from './TextField.svelte';
	import YearSetup from './YearSetup.svelte';

	let { transaction }: { transaction?: Transaction } = $props();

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
	let saving = $state<'close' | 'another'>();
	let failure = $state('');

	// Date, type and currency of a new one aren't worth a question before closing.
	const typed = () =>
		JSON.stringify([
			amountText,
			primary,
			secondary,
			name,
			description,
			...(original ? [type, currency, date] : [])
		]);
	let untouched = $state(typed());
	$effect(() => {
		editor.dirty = typed() !== untouched;
	});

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
			if (wanted === year) categoriesFailure = errorText(error);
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

	function addCategory(parent?: string) {
		const siblings = parent
			? (choices.find((category) => category.name === parent)?.secondaries ?? [])
			: choices;
		newCategory = { type, parent, siblings: siblings.map(({ name }) => name) };
	}

	async function categoryAdded(name: string | null) {
		const parent = newCategory?.parent;
		newCategory = undefined;
		await invalidate('app:categories');
		if (year !== null) await loadCategories(year);
		const match = choices.find((category) => category.name === (parent ?? name));
		if (!match) return; // loading failed: the form says so
		primary = match.name;
		secondary = parent === undefined ? null : name;
	}

	// Again when the user changes categories while this form is open.
	$effect(() => {
		if (year !== null && categoryChanges.count >= 0) void untrack(() => loadCategories(year));
	});

	$effect(() => {
		if (editor.focusRequests > 0) amountInput?.focus();
	});

	onMount(() => {
		const before = document.activeElement;
		amountInput?.focus({ preventScroll: true });
		if (original) amountInput?.select();
		return () => {
			editor.dirty = false;
			if (before instanceof HTMLElement && before.isConnected) before.focus();
		};
	});

	function changeType(choice: TransactionType) {
		type = choice;
		primary = secondary = null;
		categoryNotice = '';
	}

	/** Ready for the next one. Date, type and currency stay, for a pile of receipts. */
	async function startAnother() {
		amountText = name = description = '';
		primary = secondary = null;
		submitted = false;
		categoryNotice = '';
		untouched = typed();
		await tick(); // the field is disabled while saving
		amountInput?.focus();
	}

	async function save(then: 'close' | 'another') {
		if (saving) return; // pressing twice must not save twice
		submitted = true;
		failure = '';
		if (value === null) return amountInput?.focus();
		if (primary === null) {
			categoryArea?.scrollIntoView({ block: 'center' });
			return categoryArea?.querySelector('input')?.focus({ preventScroll: true });
		}
		if (!validDate) return dateInput?.focus();

		saving = then;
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
			failure = errorText(error, 'saveTransaction');
			saving = undefined;
			return;
		}
		saving = undefined;
		toast.show(t.common.saved);
		void invalidate('app:transactions');
		if (then === 'another') return startAnother();
		editor.dirty = false;
		editor.close();
	}

	function onkeydown(event: KeyboardEvent) {
		if (event.key !== 'Enter' || !(event.ctrlKey || event.metaKey)) return;
		event.preventDefault();
		void save(original ? 'close' : 'another');
	}
</script>

<aside
	aria-label={title}
	class="sticky top-0 z-20 flex h-dvh animate-panel flex-col border-l border-base-300 bg-base-100 @max-[80rem]/frame:fixed @max-[80rem]/frame:inset-y-0 @max-[80rem]/frame:right-0 @max-[80rem]/frame:w-[min(23rem,100vw)] @max-[80rem]/frame:shadow-float"
>
	<header class="flex items-center justify-between gap-2 px-5 pt-4 pb-3">
		<h2 class="text-base font-semibold">{title}</h2>
		<div class="flex">
			{#if original}
				<IconButton
					icon={Trash2}
					label={t.common.delete}
					danger
					disabled={!!saving}
					onclick={() => editor.askDelete(original)}
				/>
			{/if}
			<IconButton icon={X} label={t.common.close} onclick={() => editor.close()} />
		</div>
	</header>

	<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
	<form
		class="flex min-h-0 flex-1 flex-col"
		novalidate
		{onkeydown}
		onsubmit={(event) => {
			event.preventDefault();
			void save('close');
		}}
	>
		<div class="min-h-0 flex-1 overflow-y-auto px-5 pb-4">
			<fieldset disabled={!!saving} class="flex min-w-0 flex-col gap-4">
				<Segmented
					name="{id}-type"
					label={t.form.type}
					wide
					options={[
						{ value: 'expense', label: t.form.types.expense },
						{ value: 'income', label: t.form.types.income }
					]}
					value={type}
					onchange={changeType}
				/>

				<div>
					<label for="{id}-amount" class="text-caption font-medium">{t.form.amount}</label>
					<div class="flex items-center gap-2">
						<input
							id="{id}-amount"
							bind:this={amountInput}
							bind:value={amountText}
							class="h-12 min-w-0 flex-1 border-b-2 border-base-300 bg-transparent text-3xl font-bold tabular-nums outline-none placeholder:text-muted/60 focus:border-primary"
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
								class="select h-9 w-22 shrink-0 text-sm font-semibold"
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
							'mt-1 min-h-5 text-caption tabular-nums',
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

				<div class="flex flex-col gap-3" bind:this={categoryArea}>
					{#if categoryNotice}<p role="status" class="text-warning">{categoryNotice}</p>{/if}
					{#if categoriesFailure}
						<ErrorState
							message={categoriesFailure}
							onretry={() => year !== null && loadCategories(year)}
						/>
					{:else if !categories || (year !== null && categories.year !== year)}
						<div role="status" aria-label={t.common.loading}>
							<Skeleton class="h-24 rounded-field" />
						</div>
					{:else if categories.groups.expense.length + categories.groups.income.length === 0}
						{#key categories.year}
							<YearSetup
								year={categories.year}
								onsaved={async () => {
									await invalidate('app:categories');
									if (year !== null) await loadCategories(year);
								}}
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
						class="textarea w-full text-sm"></textarea>
				</div>
			</fieldset>
		</div>

		<footer class="flex flex-col gap-3 border-t border-base-300 px-5 py-3">
			{#if failure}<Alert message={failure} />{/if}
			<div class="flex gap-2 *:flex-1">
				{#if !original}
					<Button
						variant="secondary"
						title="Ctrl + Enter"
						loading={saving === 'another'}
						disabled={!!saving}
						onclick={() => save('another')}
					>
						{t.form.saveAndNew}
					</Button>
				{/if}
				<Button type="submit" loading={saving === 'close'} disabled={!!saving}>
					{t.common.save}
				</Button>
			</div>
		</footer>
	</form>
</aside>

<Dialog
	open={!!newCategory}
	title={newCategory?.parent
		? t.categories.addSubTo(newCategory.parent)
		: t.categories.addTo[newCategory?.type ?? type]}
	onclose={() => (newCategory = undefined)}
>
	{#if newCategory && year !== null}
		<CategoryForm {year} target={newCategory} ondone={categoryAdded} />
	{/if}
</Dialog>
