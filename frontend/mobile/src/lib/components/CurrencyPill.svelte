<!-- A small currency choice for the corner of a screen. Taller than it looks, to be easy to tap. -->
<script lang="ts">
	import ChevronDown from '@lucide/svelte/icons/chevron-down';

	type Props = {
		label: string;
		codes: string[];
		value: string;
		onchange: (code: string) => unknown;
	};

	let { label, codes, value, onchange }: Props = $props();
</script>

<div class="relative grid h-12 shrink-0 items-center">
	<select
		aria-label={label}
		class="peer absolute inset-0 cursor-pointer opacity-0"
		{value}
		onchange={({ currentTarget }) => onchange(currentTarget.value)}
	>
		{#each codes as code (code)}<option>{code}</option>{/each}
	</select>
	<span
		class="pointer-events-none flex items-center gap-1 rounded-full bg-current/15 py-1 pr-2 pl-3 text-caption font-semibold peer-focus-visible:outline-2 peer-focus-visible:outline-current"
		aria-hidden="true"
	>
		{value}
		<ChevronDown size={16} />
	</span>
</div>
