import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

// The app calls /api/...; Vite forwards it to the backend without the prefix.
// One origin means no CORS and only one port to forward to the phone.
const proxy = {
	'/api': {
		target: 'http://127.0.0.1:8000',
		rewrite: (path: string) => path.replace(/^\/api/, '')
	}
};

export default defineConfig(({ mode }) => ({
	plugins: [
		tailwindcss(),
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			// Single-page app: every route is served by the fallback page.
			adapter: adapter(
				mode === 'android'
					? { pages: 'build-android', fallback: 'index.html' }
					: { fallback: '200.html' }
			),
			// The Android app has the files already inside.
			serviceWorker: { register: mode !== 'android' }
		})
	],
	server: {
		host: '127.0.0.1',
		port: 5173,
		strictPort: true,
		proxy,
		fs: { allow: ['..'] } // lets the dev server read ../core
	},
	preview: { host: '127.0.0.1', port: 4173, strictPort: true, proxy }
}));
