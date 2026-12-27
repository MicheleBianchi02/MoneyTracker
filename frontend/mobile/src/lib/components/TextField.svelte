<script lang="ts">
	import Eye from '@lucide/svelte/icons/eye';
	import EyeOff from '@lucide/svelte/icons/eye-off';
	import type { HTMLInputAttributes } from 'svelte/elements';
	import { t } from '#lib/i18n/index.ts';

	type Props = Omit<HTMLInputAttributes, 'type' | 'value'> & {
		label: string;
		value: string;
		type?: 'text' | 'password' | 'date';
		hint?: string;
		error?: string;
		input?: HTMLInputElement;
	};

	let {
		label,
		value = $bindable(),
		type = 'text',
		hint,
		error,
		input = $bindable(),
		...rest
	}: Props = $props();

	const id = $props.id();
	let revealed = $state(false);
	let note = $derived(error || hint);
</script>

<div>
	<label for={id} class="mb-1 block text-caption font-medium">{label}</label>
	<div class="relative">
		<input
			{id}
			type={revealed ? 'text' : type}
			class={[
				'input h-12 w-full text-base focus:[--input-color:var(--color-primary)]',
				type === 'password' && 'pr-12',
				error && 'input-error'
			]}
			aria-invalid={error ? true : undefined}
			aria-describedby={note ? `${id}-note` : undefined}
			bind:this={input}
			bind:value
			{...rest}
		/>
		{#if type === 'password'}
			<button
				type="button"
				class="absolute inset-y-0 right-0 z-1 grid w-12 place-items-center rounded-field text-muted"
				aria-label={revealed ? t.auth.hidePassword : t.auth.showPassword}
				onclick={() => (revealed = !revealed)}
			>
				{#if revealed}<EyeOff size={20} />{:else}<Eye size={20} />{/if}
			</button>
		{/if}
	</div>
	{#if note}
		<p id="{id}-note" class={['mt-1 text-caption', error ? 'text-error' : 'text-muted']}>{note}</p>
	{/if}
</div>
