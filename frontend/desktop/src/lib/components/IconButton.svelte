<!-- A button with only an icon. Its label is also its tooltip. -->
<script lang="ts">
	import type { LucideIcon } from '@lucide/svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';

	type Props = HTMLButtonAttributes & { icon: LucideIcon; label: string; danger?: boolean };

	let { icon: Icon, label, danger = false, ...rest }: Props = $props();
</script>

<button
	type="button"
	aria-label={label}
	title={label}
	class={[
		'grid size-8 shrink-0 place-items-center rounded-field text-muted transition-colors disabled:opacity-40',
		danger
			? 'enabled:hover:bg-error/10 enabled:hover:text-error'
			: 'enabled:hover:bg-base-content/8 enabled:hover:text-base-content'
	]}
	{...rest}
>
	<Icon size="1rem" aria-hidden="true" />
</button>
