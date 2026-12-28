<script lang="ts">
	import type { HTMLButtonAttributes } from 'svelte/elements';

	type Props = HTMLButtonAttributes & {
		variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
		/** As wide as its container. */
		wide?: boolean;
		/** Shows a spinner and blocks further presses. */
		loading?: boolean;
	};

	let {
		children,
		type = 'button',
		variant = 'primary',
		wide = false,
		loading = false,
		disabled,
		...rest
	}: Props = $props();
</script>

<button
	{type}
	disabled={disabled || loading}
	aria-busy={loading}
	class={[
		'btn h-auto min-h-9 px-4 py-1.5 text-sm transition-transform active:scale-[0.98]',
		{
			primary: 'btn-primary',
			secondary: 'btn-secondary',
			danger: 'btn-error',
			ghost: 'btn-ghost'
		}[variant],
		wide && 'w-full'
	]}
	{...rest}
>
	{#if loading}<span class="loading loading-xs loading-spinner" aria-hidden="true"></span>{/if}
	{@render children?.()}
</button>
