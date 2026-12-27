<!-- Options of which exactly one is chosen. In a row, or more if the text is large. -->
<script lang="ts" generics="Value extends string">
	type Props = {
		name: string;
		label: string;
		options: { value: Value; label: string }[];
		value: Value;
		onchange: (value: Value) => void;
	};

	let { name, label, options, value, onchange }: Props = $props();
</script>

<div
	role="radiogroup"
	aria-label={label}
	class="flex flex-wrap gap-1 rounded-field bg-base-200 p-1"
>
	{#each options as option (option.value)}
		<label
			class="grid h-12 min-w-fit flex-1 cursor-pointer place-items-center rounded-field px-1 text-muted has-checked:bg-primary has-checked:font-semibold has-checked:text-primary-content has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary"
		>
			<input
				type="radio"
				class="sr-only"
				{name}
				value={option.value}
				checked={value === option.value}
				onchange={() => onchange(option.value)}
			/>
			{option.label}
		</label>
	{/each}
</div>
