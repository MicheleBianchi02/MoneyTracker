<!-- Creates the first categories of a year from a list of suggestions. -->
<script lang="ts">
	import {
		categoryNameProblem,
		type NameProblem,
		type NewCategory,
		type TransactionType
	} from '@moneytracker/core';
	import Plus from '@lucide/svelte/icons/plus';
	import { api } from '#lib/api.ts';
	import { errorText } from '#lib/errors.ts';
	import { t } from '#lib/i18n/index.ts';
	import Alert from './Alert.svelte';
	import Button from './Button.svelte';
	import CategoryBadge from './CategoryBadge.svelte';
	import TextField from './TextField.svelte';

	type Props = { year: number; onsaved: () => unknown };
	type Choice = { name: string; checked: boolean };
	type Suggestion = Choice & { secondaries: Choice[] };

	let { year, onsaved }: Props = $props();

	const types: TransactionType[] = ['expense', 'income'];
	const suggestions = (type: TransactionType): Suggestion[] =>
		t.setup.suggestions[type].map(({ name, common, secondaries }) => ({
			name,
			checked: common,
			secondaries: secondaries.map((secondary) => ({ name: secondary, checked: true }))
		}));

	let groups = $state({ expense: suggestions('expense'), income: suggestions('income') });
	let ownNames = $state({ expense: '', income: '' });
	let problems = $state<Record<TransactionType, NameProblem | null>>({
		expense: null,
		income: null
	});
	let saving = $state(false);
	let failure = $state('');

	function addOwn(type: TransactionType) {
		const name = ownNames[type].trim();
		const problem = categoryNameProblem(
			name,
			groups[type].map((group) => group.name)
		);
		problems[type] = problem;
		if (problem) return;
		groups[type].push({ name, checked: true, secondaries: [] });
		ownNames[type] = '';
	}

	async function save() {
		if (saving) return;
		const chosen: NewCategory[] = types.flatMap((category_type) =>
			groups[category_type]
				.filter(({ checked }) => checked)
				.flatMap(({ name: primary, secondaries }) =>
					[null, ...secondaries.filter(({ checked }) => checked).map(({ name }) => name)].map(
						(secondary) => ({ year, category_type, primary, secondary })
					)
				)
		);
		failure = chosen.length === 0 ? t.setup.chooseOne : '';
		if (failure) return;
		saving = true;
		try {
			await api.addCategories(chosen);
			await onsaved();
		} catch (error) {
			failure = errorText(error);
		} finally {
			saving = false;
		}
	}
</script>

<!-- Not a form: it is also shown inside the one of a transaction. -->
<div class="flex flex-col gap-6">
	{#each types as type (type)}
		<div role="group" aria-label={t.setup.types[type]}>
			<p class="mb-1 font-semibold" aria-hidden="true">{t.setup.types[type]}</p>
			<ul class="divide-y divide-base-300">
				{#each groups[type] as group (group.name)}
					<li class="py-1">
						<label class="flex min-h-9 cursor-pointer items-center gap-3">
							<CategoryBadge name={group.name} size="tiny" />
							<span class="min-w-0 flex-1 font-medium break-words">{group.name}</span>
							<input
								type="checkbox"
								class="checkbox checkbox-primary"
								bind:checked={group.checked}
							/>
						</label>
						{#if group.checked && group.secondaries.length > 0}
							<div
								role="group"
								aria-label={t.setup.subcategoriesOf(group.name)}
								class="flex animate-fade flex-wrap gap-2 pb-3"
							>
								{#each group.secondaries as secondary (secondary.name)}
									<label
										class="flex min-h-9 cursor-pointer items-center rounded-field border border-base-300 px-3 text-muted has-checked:border-primary has-checked:bg-primary/10 has-checked:font-medium has-checked:text-primary has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary"
									>
										<input type="checkbox" class="sr-only" bind:checked={secondary.checked} />
										{secondary.name}
									</label>
								{/each}
							</div>
						{/if}
					</li>
				{/each}
			</ul>
			<div class="mt-2 flex items-start gap-2">
				<div class="min-w-0 flex-1">
					<TextField
						label={t.setup.own[type]}
						autocomplete="off"
						error={problems[type] ? t.categories.problems[problems[type]] : undefined}
						bind:value={ownNames[type]}
						onkeydown={(event: KeyboardEvent) => {
							if (event.key !== 'Enter') return;
							event.preventDefault();
							addOwn(type);
						}}
					/>
				</div>
				<button
					type="button"
					aria-label={t.setup.addOwn[type]}
					class="mt-[1.55rem] grid size-9 shrink-0 place-items-center rounded-field bg-secondary text-secondary-content"
					onclick={() => addOwn(type)}
				>
					<Plus size="1rem" aria-hidden="true" />
				</button>
			</div>
		</div>
	{/each}
	<div class="flex flex-col gap-3">
		<p class="text-caption text-muted">{t.setup.changeLater}</p>
		{#if failure}<Alert message={failure} />{/if}
		<Button loading={saving} onclick={save}>{t.setup.saveCategories}</Button>
	</div>
</div>
