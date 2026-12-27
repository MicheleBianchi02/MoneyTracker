import { defineConfig } from '@playwright/test';

// Needs the development backend: frontend/scripts/dev-backend.sh
export default defineConfig({
	testDir: 'e2e',
	testMatch: '**/*.e2e.ts',
	fullyParallel: true, // every test has its own account
	use: {
		baseURL: 'http://127.0.0.1:4173',
		channel: 'chrome', // the installed Chrome, so no browser download is needed
		serviceWorkers: 'block', // it would hide requests from page.route. pwa.e2e.ts allows it
		viewport: { width: 360, height: 800 }
	},
	webServer: { command: 'npm run build && npm run preview', port: 4173 }
});
