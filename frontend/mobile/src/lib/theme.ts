import type { SettingValues } from '@moneytracker/core';
import { isAndroidApp } from './server-address.ts';

export type Theme = SettingValues['theme'];

// Both are also used in app.html, before the app starts.
const THEME_KEY = 'mt-theme';
/** Of the phone's status bar. Same colours as base-200 in app.css. */
const BAR_COLORS = { light: '#f4f5fa', dark: '#0f1117' };

export function applyTheme(theme: Theme) {
	localStorage.setItem(THEME_KEY, theme);
	if (theme === 'system') delete document.documentElement.dataset.theme;
	else document.documentElement.dataset.theme = `mt-${theme}`;

	// There is one for each setting of the phone. A chosen theme goes in both.
	for (const phone of ['light', 'dark'] as const) {
		document
			.querySelector(`meta[name="theme-color"][media*="${phone}"]`)
			?.setAttribute('content', BAR_COLORS[theme === 'system' ? phone : theme]);
	}
	if (isAndroidApp) void import('./android.ts').then(({ setBarStyle }) => setBarStyle(theme));
}

/** The one used last on this phone, before the server says the user's. */
export const getSavedTheme = () => (localStorage.getItem(THEME_KEY) as Theme | null) ?? 'system';
