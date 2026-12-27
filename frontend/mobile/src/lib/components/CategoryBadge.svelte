<!-- The backend stores no icons, so a category gets its first letter and a colour of its own. -->
<script lang="ts">
	import { colorIndex } from '@moneytracker/core';

	let { name, small = false }: { name: string; small?: boolean } = $props();

	const COLORS = 10; // --color-category-0 to 9 in app.css
	let letter = $derived([...name.trim()][0]?.toLocaleUpperCase() ?? '?');
</script>

<span
	class={[
		'grid shrink-0 place-items-center rounded-full font-semibold category-badge',
		small ? 'size-7 text-caption' : 'size-10'
	]}
	style:--hue="var(--color-category-{colorIndex(name, COLORS)})"
	aria-hidden="true"
>
	{letter}
</span>
