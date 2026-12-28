<!-- The frame of the app: navigation, page and side panel. -->
<script lang="ts">
	import { page } from '$app/state';
	import { appControl } from '#lib/app-control.svelte.ts';
	import ConfirmDialog from '#lib/components/ConfirmDialog.svelte';
	import DeleteTransaction from '#lib/components/DeleteTransaction.svelte';
	import ShortcutsDialog from '#lib/components/ShortcutsDialog.svelte';
	import Sidebar from '#lib/components/Sidebar.svelte';
	import TransactionPanel from '#lib/components/TransactionPanel.svelte';
	import { exchangeRates } from '#lib/exchange-rates.svelte.ts';
	import { editor } from '#lib/editor.svelte.ts';
	import { t } from '#lib/i18n/index.ts';
	import { isTaken } from '#lib/keys.ts';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	let showsShortcuts = $state(false);
	let asksQuit = $state(false);
	let quitting = $state(false);
	let quitFailure = $state('');

	async function quit() {
		quitting = true;
		quitFailure = '';
		try {
			await appControl.quit();
			editor.dirty = false; // closing the tab must not ask any more
		} catch {
			quitFailure = t.quit.failed;
		} finally {
			quitting = false;
		}
	}

	function onkeydown(event: KeyboardEvent) {
		if (event.key === 'Escape' && editor.current && !document.querySelector('dialog[open]')) {
			if (event.defaultPrevented) return;
			event.preventDefault(); // the same press would close the question at once
			editor.close();
			return;
		}
		if (isTaken(event)) return;
		if (event.key === 'n' || event.key === 'N') editor.add();
		else if (event.key === '?') showsShortcuts = true;
		else return;
		event.preventDefault();
	}
</script>

<svelte:window
	{onkeydown}
	onbeforeunload={(event: BeforeUnloadEvent) => {
		if (editor.dirty) event.preventDefault();
	}}
/>

<!-- The layout follows the room in rem, so a larger text counts like a narrower window. -->
<div class="@container/frame">
	<div
		class={[
			'grid min-h-dvh grid-cols-[13.75rem_minmax(0,1fr)] overflow-x-clip @max-[68.75rem]/frame:grid-cols-[4.25rem_minmax(0,1fr)]',
			editor.current && '@min-[80rem]/frame:grid-cols-[13.75rem_minmax(0,1fr)_23rem]'
		]}
	>
		<Sidebar
			username={data.user.username}
			onshortcuts={() => (showsShortcuts = true)}
			onquit={() => (asksQuit = true)}
		/>
		<main class="mx-auto w-full max-w-[84rem] min-w-0 px-6 pb-10 @max-[68.75rem]/frame:px-4">
			<p role="status" class={['text-caption text-muted', exchangeRates.arriving && 'pt-3']}>
				{exchangeRates.arriving ? t.common.ratesArriving : ''}
			</p>
			<!-- Fades in each screen, but nothing when only its address changes. -->
			{#key page.route.id}<div class="animate-page">{@render children()}</div>{/key}
		</main>
		{#if editor.current}
			{#key editor.current.key}<TransactionPanel transaction={editor.current.transaction} />{/key}
		{/if}
	</div>
</div>

<ShortcutsDialog open={showsShortcuts} onclose={() => (showsShortcuts = false)} />
<DeleteTransaction />
<ConfirmDialog
	open={editor.asking}
	title={t.form.discardTitle}
	text={t.form.discardText}
	confirmLabel={t.form.discard}
	cancelLabel={t.form.keepEditing}
	onconfirm={() => editor.discard()}
	oncancel={() => editor.keep()}
/>
<ConfirmDialog
	open={asksQuit}
	title={t.quit.title}
	text={t.quit.text}
	confirmLabel={t.nav.quit}
	harmless
	failure={quitFailure}
	loading={quitting}
	onconfirm={quit}
	oncancel={() => (asksQuit = false)}
/>
