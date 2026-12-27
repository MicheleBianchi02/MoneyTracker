<script lang="ts">
	import type { LucideIcon } from '@lucide/svelte';
	import ChartColumn from '@lucide/svelte/icons/chart-column';
	import House from '@lucide/svelte/icons/house';
	import List from '@lucide/svelte/icons/list';
	import Plus from '@lucide/svelte/icons/plus';
	import Settings from '@lucide/svelte/icons/settings';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { t } from '#lib/i18n/index.ts';

	type Tab = {
		path: '' | 'transactions' | 'reports' | 'settings';
		label: string;
		icon: LucideIcon;
	};

	const home: Tab = { path: '', label: t.nav.home, icon: House };
	const transactions: Tab = { path: 'transactions', label: t.nav.transactions, icon: List };
	const reports: Tab = { path: 'reports', label: t.nav.reports, icon: ChartColumn };
	const settings: Tab = { path: 'settings', label: t.nav.settings, icon: Settings };
</script>

{#snippet tab({ path, label, icon: Icon }: Tab, active = page.url.pathname === resolve(path))}
	<a
		href={resolve(path)}
		aria-current={active ? 'page' : undefined}
		class={[
			'flex h-[64px] min-w-0 flex-col items-center justify-center gap-1 rounded-field text-[12px]',
			active ? 'font-semibold text-primary' : 'text-muted'
		]}
	>
		<Icon size={22} aria-hidden="true" />
		{label}
	</a>
{/snippet}

<!-- Sized in px: five tabs have no room to grow with the text size. -->
<nav
	aria-label={t.nav.label}
	class="fixed inset-x-0 bottom-0 z-10 border-t border-base-300 bg-base-100 pb-[env(safe-area-inset-bottom)]"
>
	<div class="mx-auto grid max-w-md grid-cols-[1fr_1.25fr_1fr_1.25fr_1fr]">
		{@render tab(home)}
		{@render tab(transactions)}
		<a
			href={resolve('transactions/new')}
			aria-label={t.nav.add}
			class="-mt-6 grid size-[56px] place-items-center place-self-center rounded-full hero-gradient shadow-card transition-transform active:scale-[0.97]"
		>
			<Plus size={28} aria-hidden="true" />
		</a>
		{@render tab(reports)}
		{@render tab(settings)}
	</div>
</nav>
