import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
	appId: 'io.github.michelebianchi02.moneytracker', // another one would be another app
	appName: 'MoneyTracker',
	webDir: 'build-android',
	plugins: {
		// The pages draw behind the system bars, and leave room for them.
		SystemBars: { insetsHandling: 'native', initialViewportFitValueHint: 'cover' }
	}
};

export default config;
