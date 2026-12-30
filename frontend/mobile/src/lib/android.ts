// What only the Android app needs. Loaded only there: see isAndroidApp.
import { App } from '@capacitor/app';
import { SystemBars, SystemBarsStyle } from '@capacitor/core';
import type { Theme } from './theme.ts';

const BAR_STYLES = {
	system: SystemBarsStyle.Default,
	light: SystemBarsStyle.Light,
	dark: SystemBarsStyle.Dark
};

/**
 * Older versions of Android's WebView keep the pages out of the strips with the clock and
 * the buttons. The strips then follow the phone's theme, and so must what is on them.
 */
const drawsBehindBars = Number(/Chrome\/(\d+)/.exec(navigator.userAgent)?.[1]) >= 140;

/** Keeps the clock and the icons of the phone readable over the theme of the app. */
export async function setBarStyle(theme: Theme) {
	if (drawsBehindBars) await SystemBars.setStyle({ style: BAR_STYLES[theme] });
}

/** Back goes to the previous screen, and leaves the app from the first one. */
export const handleBack = () =>
	App.addListener('backButton', ({ canGoBack }) => {
		if (canGoBack) history.back();
		else void App.minimizeApp();
	});
