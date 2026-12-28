<!-- Shows a sign, so the meaning never depends on the colour alone. -->
<script lang="ts">
	import { formatAmount } from '@moneytracker/core';
	import { page } from '$app/state';

	type Props = {
		/** Negative for expenses. */
		value: number;
		/** Currency code. Left out, no currency is shown. */
		currency?: string;
		/** plain inherits the text colour. unsigned too, where a heading already says what it is. */
		tone?: 'signed' | 'plain' | 'unsigned';
	};

	let { value, currency, tone = 'signed' }: Props = $props();

	// What would show as 0.00 has no sign.
	let sign = $derived(tone === 'unsigned' || Math.abs(value) < 0.005 ? '' : value > 0 ? '+' : '−');
	let format = $derived(page.data.settings?.value_format.value ?? 'comma_dot');
	let symbol = $derived(
		page.data.currencies?.find(({ code }) => code === currency)?.symbol ?? currency
	);
	let text = $derived([sign, formatAmount(value, format), symbol].filter(Boolean).join('\u00a0'));
</script>

<span
	class={[
		'tabular-nums',
		tone === 'signed' && sign === '+' && 'text-income',
		tone === 'signed' && sign === '−' && 'text-expense'
	]}
>
	{text}
</span>
