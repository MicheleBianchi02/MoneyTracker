<script lang="ts">
	import type { HTMLButtonAttributes } from 'svelte/elements';

	type Props = HTMLButtonAttributes & {
		variant?: 'primary' | 'secondary';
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
		'btn h-12 w-full text-base transition-transform active:scale-[0.97]',
		variant === 'primary' ? 'btn-primary' : 'btn-secondary'
	]}
	{...rest}
>
	{#if loading}<span class="loading loading-sm loading-spinner" aria-hidden="true"></span>{/if}
	{@render children?.()}
</button>
