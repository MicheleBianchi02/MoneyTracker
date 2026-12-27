import type { SettingValues } from '@moneytracker/core';

export type Theme = SettingValues['theme'];

/** Also read in app.html, before the app starts. */
const THEME_KEY = 'mt-theme';

export function applyTheme(theme: Theme) {
	localStorage.setItem(THEME_KEY, theme);
	if (theme === 'system') delete document.documentElement.dataset.theme;
	else document.documentElement.dataset.theme = `mt-${theme}`;
}
