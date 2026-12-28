<script lang="ts">
	import { t } from '#lib/i18n/index.ts';
	import Dialog from './Dialog.svelte';

	let { open, onclose }: { open: boolean; onclose: () => void } = $props();

	const shortcuts: { keys: string[]; text: string }[] = [
		{ keys: ['N'], text: t.shortcuts.add },
		{ keys: ['/'], text: t.shortcuts.search },
		{ keys: ['←', '→'], text: t.shortcuts.month },
		{ keys: ['↑', '↓'], text: t.shortcuts.move },
		{ keys: ['Enter'], text: t.shortcuts.edit },
		{ keys: ['Delete'], text: t.shortcuts.delete },
		{ keys: ['Ctrl + Enter'], text: t.shortcuts.saveAndNew },
		{ keys: ['Esc'], text: t.shortcuts.close },
		{ keys: ['?'], text: t.shortcuts.help }
	];
</script>

<Dialog {open} title={t.nav.shortcuts} {onclose}>
	<dl class="mt-3 divide-y divide-base-300">
		{#each shortcuts as { keys, text } (text)}
			<div class="flex items-center justify-between gap-4 py-2">
				<dt class="order-2 flex shrink-0 gap-1">
					{#each keys as key (key)}<kbd
							class="rounded border border-base-300 bg-base-200 px-1.5 py-0.5 text-caption"
						>
							{key}
						</kbd>{/each}
				</dt>
				<dd class="text-muted">{text}</dd>
			</div>
		{/each}
	</dl>
</Dialog>
