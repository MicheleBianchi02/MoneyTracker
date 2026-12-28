<!-- The main navigation. In a narrow window only its icons are left. -->
<script lang="ts">
	import ChartColumn from '@lucide/svelte/icons/chart-column';
	import Keyboard from '@lucide/svelte/icons/keyboard';
	import LayoutDashboard from '@lucide/svelte/icons/layout-dashboard';
	import LogOut from '@lucide/svelte/icons/log-out';
	import Plus from '@lucide/svelte/icons/plus';
	import Power from '@lucide/svelte/icons/power';
	import ReceiptText from '@lucide/svelte/icons/receipt-text';
	import Settings from '@lucide/svelte/icons/settings';
	import Tags from '@lucide/svelte/icons/tags';
	import type { LucideIcon } from '@lucide/svelte';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { appControl } from '#lib/app-control.svelte.ts';
	import { editor } from '#lib/editor.svelte.ts';
	import { t } from '#lib/i18n/index.ts';
	import { endSession } from '#lib/session.ts';
	import Logo from './Logo.svelte';

	type Props = { username: string; onshortcuts: () => void; onquit: () => void };

	let { username, onshortcuts, onquit }: Props = $props();

	const links = [
		{ href: resolve(''), label: t.nav.dashboard, icon: LayoutDashboard },
		{ href: resolve('transactions'), label: t.nav.transactions, icon: ReceiptText },
		{ href: resolve('reports'), label: t.nav.reports, icon: ChartColumn },
		{ href: resolve('categories'), label: t.nav.categories, icon: Tags }
	];
	const settings = { href: resolve('settings'), label: t.nav.settings, icon: Settings };

	const ENTRY =
		'flex min-h-9 w-full items-center gap-3 rounded-field px-2.5 text-left text-muted transition-colors hover:bg-base-content/6 hover:text-base-content @max-[68.75rem]/frame:justify-center @max-[68.75rem]/frame:px-0';
</script>

{#snippet content(Icon: LucideIcon, label: string)}
	<Icon size="1.125rem" class="shrink-0" aria-hidden="true" />
	<span class="min-w-0 truncate @max-[68.75rem]/frame:sr-only">{label}</span>
{/snippet}

{#snippet link({ href, label, icon }: { href: string; label: string; icon: LucideIcon })}
	<!-- eslint-disable svelte/no-navigation-without-resolve -- resolved above -->
	<a
		{href}
		title={label}
		aria-current={page.url.pathname === href ? 'page' : undefined}
		class={[
			ENTRY,
			'aria-[current=page]:bg-primary/12 aria-[current=page]:font-semibold aria-[current=page]:text-primary'
		]}
	>
		{@render content(icon, label)}
	</a>
	<!-- eslint-enable svelte/no-navigation-without-resolve -->
{/snippet}

{#snippet action(icon: LucideIcon, label: string, onclick: () => void)}
	<button type="button" title={label} class={ENTRY} {onclick}>
		{@render content(icon, label)}
	</button>
{/snippet}

<nav
	aria-label={t.nav.label}
	class="sticky top-0 z-20 flex h-dvh flex-col gap-1 overflow-y-auto border-r border-base-300 bg-base-100/70 p-3 backdrop-blur-xl"
>
	<div class="mb-3 flex h-10 items-center gap-2.5 px-1 @max-[68.75rem]/frame:justify-center">
		<Logo />
		<span class="truncate font-semibold @max-[68.75rem]/frame:sr-only">{t.appName}</span>
	</div>

	<button
		type="button"
		title="{t.nav.add} (N)"
		class="btn mb-3 min-h-9 justify-start gap-3 px-2.5 text-sm btn-primary @max-[68.75rem]/frame:justify-center @max-[68.75rem]/frame:px-0"
		onclick={() => editor.add()}
	>
		<Plus size="1.125rem" class="shrink-0" aria-hidden="true" />
		<span class="min-w-0 truncate @max-[68.75rem]/frame:sr-only">{t.nav.add}</span>
		<kbd class="ml-auto text-tiny opacity-75 @max-[68.75rem]/frame:hidden" aria-hidden="true">
			N
		</kbd>
	</button>

	{#each links as entry (entry.href)}{@render link(entry)}{/each}

	<div class="mt-auto flex flex-col gap-1 pt-4">
		{@render link(settings)}
		{@render action(Keyboard, t.nav.shortcuts, onshortcuts)}
		<hr class="my-2 border-base-300" />
		<p
			class="truncate px-2.5 text-caption text-muted @max-[68.75rem]/frame:sr-only"
			title={username}
		>
			{username}
		</p>
		{@render action(LogOut, t.nav.logout, () => editor.before(() => endSession()))}
		{#if appControl.canQuit}{@render action(Power, t.nav.quit, onquit)}{/if}
	</div>
</nav>
