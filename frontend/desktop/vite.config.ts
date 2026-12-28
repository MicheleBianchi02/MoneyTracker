import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

// The app calls /api/...; Vite forwards it to the backend without the prefix.
// One origin means no CORS, exactly as in the real app.
const proxy = {
	'/api': {
		target: `http://127.0.0.1:${process.env.MT_PORT ?? 8000}`,
		rewrite: (path: string) => path.replace(/^\/api/, '')
	}
};

export default defineConfig({
	plugins: [
		tailwindcss(),
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			// Single-page app: every route is served by the fallback page.
			adapter: adapter({ fallback: '200.html' })
		})
	],
	server: {
		host: '127.0.0.1',
		port: 5174,
		strictPort: true,
		proxy,
		fs: { allow: ['..'] } // lets the dev server read ../core
	},
	preview: { host: '127.0.0.1', port: 4174, strictPort: true, proxy }
});
