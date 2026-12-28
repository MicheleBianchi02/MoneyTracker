<!-- The name of a new or existing category, typed where it will stand. -->
<script lang="ts">
	import { categoryNameProblem } from '@moneytracker/core';
	import Check from '@lucide/svelte/icons/check';
	import X from '@lucide/svelte/icons/x';
	import { onMount, untrack } from 'svelte';
	import { errorText } from '#lib/errors.ts';
	import { t } from '#lib/i18n/index.ts';
	import IconButton from './IconButton.svelte';

	type Props = {
		label: string;
		/** The old name, or nothing for a new category. */
		name?: string;
		hint?: string;
		/** The names already taken, without its own. */
		siblings: string[];
		onsave: (name: string) => Promise<unknown>;
		onclose: () => void;
	};

	let { label, name = '', hint, siblings, onsave, onclose }: Props = $props();

	const id = $props.id();
	let text = $state(untrack(() => name));
	let submitted = $state(false);
	let saving = $state(false);
	let failure = $state('');
	let input = $state<HTMLInputElement>();

	let problem = $derived(categoryNameProblem(text, siblings));
	let message = $derived(
		failure || (submitted && problem ? t.categories.problems[problem] : undefined)
	);

	onMount(() => {
		input?.focus();
		input?.select();
	});

	async function save(event: SubmitEvent) {
		event.preventDefault();
		submitted = true;
		if (saving) return;
		if (problem) return input?.focus();
		const wanted = text.trim();
		if (wanted === name) return onclose();
		saving = true;
		failure = '';
		try {
			await onsave(wanted);
			onclose();
		} catch (error) {
			failure = errorText(error);
		} finally {
			saving = false;
		}
	}
</script>

<form class="min-w-0 flex-1 animate-fade py-0.5" novalidate onsubmit={save}>
	<div class="flex items-center gap-1">
		<input
			bind:this={input}
			bind:value={text}
			aria-label={label}
			aria-invalid={message ? true : undefined}
			aria-describedby="{id}-note"
			autocomplete="off"
			readonly={saving}
			class="input h-8 min-w-0 flex-1 px-2 text-sm"
			oninput={() => (failure = '')}
			onkeydown={(event) => {
				if (event.key !== 'Escape') return;
				event.preventDefault();
				event.stopPropagation();
				onclose();
			}}
		/>
		<IconButton icon={Check} type="submit" label={t.common.save} disabled={saving} />
		<IconButton icon={X} label={t.common.cancel} disabled={saving} onclick={onclose} />
	</div>
	<p id="{id}-note" class={['mt-0.5 text-caption', message ? 'text-error' : 'text-muted']}>
		{message ?? hint}
	</p>
</form>
