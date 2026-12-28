<!-- A button that opens a small panel below it. Esc or a press outside closes it. -->
<script lang="ts">
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import type { LucideIcon } from '@lucide/svelte';
	import type { Snippet } from 'svelte';

	type Props = {
		label: string;
		/** What the button shows. */
		text: string;
		icon?: LucideIcon;
		/** Highlights the button, for a choice that isn't the usual one. */
		active?: boolean;
		large?: boolean;
		/** Gets a function that closes the panel. */
		children: Snippet<[() => void]>;
	};

	let { label, text, icon: Icon, active = false, large = false, children }: Props = $props();

	let open = $state(false);
	let root = $state<HTMLElement>();
	let button = $state<HTMLButtonElement>();

	function close() {
		open = false;
		button?.focus();
	}
</script>

<svelte:window
	onpointerdown={(event: PointerEvent) => {
		if (open && !root?.contains(event.target as Node)) open = false;
	}}
/>

<div
	bind:this={root}
	class="relative"
	role="presentation"
	onkeydown={(event) => {
		if (event.key !== 'Escape' || !open) return;
		event.preventDefault();
		event.stopPropagation();
		close();
	}}
>
	<button
		bind:this={button}
		type="button"
		aria-label="{label}: {text}"
		aria-haspopup="dialog"
		aria-expanded={open}
		class={[
			'flex items-center gap-2 rounded-field transition-colors',
			large
				? 'min-h-9 px-2 text-title font-semibold hover:bg-base-content/6'
				: 'min-h-9 border px-3 hover:border-primary/60',
			!large &&
				(active
					? 'border-primary bg-primary/10 font-medium text-primary'
					: 'border-base-300 bg-base-100')
		]}
		onclick={() => (open = !open)}
	>
		{#if Icon}<Icon size="1rem" class="shrink-0" aria-hidden="true" />{/if}
		{text}
		<ChevronDown size="0.875rem" class="shrink-0 opacity-60" aria-hidden="true" />
	</button>
	{#if open}
		<div
			role="dialog"
			aria-label={label}
			class="absolute top-full left-0 z-30 mt-1.5 w-72 origin-top-left animate-pop floating p-3"
		>
			{@render children(close)}
		</div>
	{/if}
</div>
