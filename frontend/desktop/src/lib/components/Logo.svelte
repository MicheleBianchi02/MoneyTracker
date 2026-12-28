<script lang="ts">
	import Wallet from '@lucide/svelte/icons/wallet';

	let { large = false }: { large?: boolean } = $props();
</script>

<span
	class={[
		'grid shrink-0 place-items-center hero-gradient shadow-card',
		large ? 'size-14 rounded-box' : 'size-8 rounded-field'
	]}
	aria-hidden="true"
>
	<Wallet size={large ? 28 : 17} />
</span>
