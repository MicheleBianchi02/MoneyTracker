<!-- Opens a transaction for editing. -->
<script lang="ts">
	import type { Transaction } from '@moneytracker/core';
	import type { Snippet } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';

	type Props = { transaction: Transaction; class?: string; children: Snippet };

	let { transaction, class: className, children }: Props = $props();

	let href = $derived(resolve('/(app)/transactions/[id]', { id: String(transaction.id) }));

	function open(event: MouseEvent) {
		event.preventDefault();
		void goto(href, { state: { transaction } });
	}
</script>

<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- href is resolved above -->
<a {href} onclick={open} class={className}>{@render children()}</a>
