import { defineConfig } from '@playwright/test';

// Tests the real thing: the built UI and the API behind the launcher.
export default defineConfig({
	testDir: 'e2e',
	testMatch: '**/*.e2e.ts',
	globalSetup: './e2e/global-setup.ts',
	fullyParallel: true, // every test has its own account
	use: {
		baseURL: 'http://127.0.0.1:4174',
		channel: 'chrome', // the installed Chrome, so no browser download is needed
		viewport: { width: 1280, height: 800 }
	},
	webServer: { command: 'npm run build && ../scripts/desktop-app.sh', port: 4174 }
});
