<!-- An amount in the user's number format, green or red when signed. -->
<script lang="ts">
	import { amountSign, amountText, type Tone } from '#lib/amount-text.ts';

	/** value: negative for expenses. currency: a code. */
	type Props = { value: number; currency?: string; tone?: Tone };

	let { value, currency, tone = 'signed' }: Props = $props();

	let sign = $derived(amountSign(value, tone));
</script>

<span
	class={[
		'tabular-nums',
		tone === 'signed' && sign === '+' && 'text-income',
		tone === 'signed' && sign === '−' && 'text-expense'
	]}
>
	{amountText(value, currency, tone)}
</span>
