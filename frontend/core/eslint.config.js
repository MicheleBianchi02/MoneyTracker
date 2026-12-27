import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import { defineConfig, globalIgnores } from 'eslint/config';
import ts from 'typescript-eslint';

const platformGlobals = ['window', 'document', 'localStorage', 'sessionStorage', 'navigator'];

export default defineConfig(
	globalIgnores(['src/api/schema.d.ts']),
	js.configs.recommended,
	ts.configs.recommended,
	prettier,
	{
		rules: {
			// TypeScript already reports undefined names.
			'no-undef': 'off'
		}
	},
	{
		// core is shared with the future desktop app: no Svelte and no browser page.
		files: ['src/**/*.ts'],
		rules: {
			'no-restricted-globals': [
				'error',
				...platformGlobals.map((name) => ({
					name,
					message: 'core must not depend on the browser page. Pass it in from the app.'
				}))
			],
			'no-restricted-imports': [
				'error',
				{ patterns: ['svelte', 'svelte/*', '@sveltejs/*', '$app/*', '#lib', '#lib/*'] }
			]
		}
	}
);
