<!-- A row of options of which exactly one is chosen. -->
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
	class="grid auto-cols-fr grid-flow-col gap-1 rounded-field bg-base-200 p-1"
>
	{#each options as option (option.value)}
		<label
			class="grid h-12 cursor-pointer place-items-center rounded-field text-muted has-checked:bg-primary has-checked:font-semibold has-checked:text-primary-content has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary"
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
