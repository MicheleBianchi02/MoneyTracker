<script lang="ts">
	import type { HTMLButtonAttributes } from 'svelte/elements';

	type Props = HTMLButtonAttributes & {
		variant?: 'primary' | 'secondary' | 'danger';
		/** Shows a spinner and blocks further presses. */
		loading?: boolean;
	};

	let {
		children,
		type = 'button',
		variant = 'primary',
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
		'btn h-auto min-h-12 w-full py-2 text-base transition-transform active:scale-[0.97]',
		{ primary: 'btn-primary', secondary: 'btn-secondary', danger: 'btn-error' }[variant]
	]}
	{...rest}
>
	{#if loading}<span class="loading loading-sm loading-spinner" aria-hidden="true"></span>{/if}
	{@render children?.()}
</button>
