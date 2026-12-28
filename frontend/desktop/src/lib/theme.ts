import type { SettingValues } from '@moneytracker/core';

export type Theme = SettingValues['theme'];

// Both are also used in app.html, before the app starts.
const THEME_KEY = 'mt-theme';
const FONT_KEY = 'mt-font-scale';

/** The backend's default, shown as 100%. */
const NORMAL_FONT = 11;
/** The server accepts any number. */
export const FONT_SIZES = { min: 8, max: 18 };

export function applyTheme(theme: Theme) {
	localStorage.setItem(THEME_KEY, theme);
	if (theme === 'system') delete document.documentElement.dataset.theme;
	else document.documentElement.dataset.theme = `mt-${theme}`;
}

export const limitFontSize = (size: number) =>
	Math.min(Math.max(Math.round(size) || NORMAL_FONT, FONT_SIZES.min), FONT_SIZES.max);

/** "118%", for people. */
export const fontPercent = (size: number) => `${Math.round((size / NORMAL_FONT) * 100)}%`;

/** Every size in the app is in rem, so this scales all of it. */
export function applyFontSize(size: number) {
	const scale = `${(limitFontSize(size) / NORMAL_FONT) * 100}%`;
	localStorage.setItem(FONT_KEY, scale);
	document.documentElement.style.fontSize = scale;
}
