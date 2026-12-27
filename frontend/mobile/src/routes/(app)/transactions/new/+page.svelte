<script lang="ts">
	import TransactionForm from '#lib/components/TransactionForm.svelte';
	import { createLeave } from '#lib/leave.ts';

	const leave = createLeave('');
</script>

<TransactionForm onclose={leave} />
