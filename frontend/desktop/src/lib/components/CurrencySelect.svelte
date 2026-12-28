<!-- Hidden for users with only one currency. -->
<script lang="ts">
	type Props = {
		label: string;
		codes: string[];
		value: string;
		onchange: (code: string) => void;
	};

	let { label, codes, value, onchange }: Props = $props();
</script>

{#if codes.length > 1}
	<select
		aria-label={label}
		class="select h-9 w-auto pr-8 text-sm font-semibold"
		{value}
		onchange={({ currentTarget }) => onchange(currentTarget.value)}
	>
		{#each codes as code (code)}<option value={code}>{code}</option>{/each}
	</select>
{/if}
