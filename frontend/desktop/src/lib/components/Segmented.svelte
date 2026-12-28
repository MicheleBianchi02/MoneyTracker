<!-- Options of which exactly one is chosen, side by side. -->
<script lang="ts" generics="Value extends string">
	type Props = {
		name: string;
		label: string;
		options: { value: Value; label: string }[];
		value: Value;
		/** As wide as its container. */
		wide?: boolean;
		onchange: (value: Value) => void;
	};

	let { name, label, options, value, wide = false, onchange }: Props = $props();
</script>

<div
	role="radiogroup"
	aria-label={label}
	class={[
		'flex-wrap gap-0.5 rounded-field border border-base-300 bg-base-200/70 p-0.5',
		wide ? 'flex' : 'inline-flex'
	]}
>
	{#each options as option (option.value)}
		<label
			class={[
				'grid min-h-8 cursor-pointer place-items-center rounded-[0.4rem] px-3 text-muted transition-colors not-has-checked:hover:text-base-content has-checked:bg-base-100 has-checked:font-semibold has-checked:text-primary has-checked:shadow-card has-focus-visible:outline-2 has-focus-visible:outline-primary',
				wide && 'flex-1'
			]}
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
