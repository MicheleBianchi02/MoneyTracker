import { describe, expect, it, vi } from 'vitest';
import { checkServer, errorMessage, parseServerAddress } from '../../src/index.ts';

describe('parseServerAddress', () => {
	it.each([
		['home.example.ts.net', 'https://home.example.ts.net'],
		['  https://Home.Example.ts.net/ ', 'https://home.example.ts.net'],
		['home.example.ts.net:8443', 'https://home.example.ts.net:8443'],
		['https://example.com/money/?a=1#b', 'https://example.com/money'],
		['http://localhost:47613', 'http://localhost:47613']
	])('%s', (typed, address) => {
		expect(parseServerAddress(typed)).toEqual({ address });
	});

	it.each([
		'',
		'   ',
		'my server',
		'https://',
		'ftp://example.com',
		'https://me:secret@example.com'
	])('refuses "%s"', (typed) => {
		expect(parseServerAddress(typed)).toEqual({ problem: 'invalid' });
	});

	it.each(['http://192.168.1.20:47613', 'http://localhost.example.com'])(
		'refuses %s, which is not encrypted',
		(typed) => {
			expect(parseServerAddress(typed)).toEqual({ problem: 'insecure' });
		}
	);
});

describe('checkServer', () => {
	const check = (answer: () => Promise<Response>) => {
		const doFetch = vi.fn<typeof fetch>(answer);
		return { doFetch, result: checkServer('https://home.example', doFetch) };
	};
	const message = (result: Promise<void>) => result.then(() => 'ok', errorMessage);

	it('accepts a MoneyTracker server, and sends it no login', async () => {
		const { doFetch, result } = check(async () =>
			Response.json({ app: 'MoneyTracker', version: '0.1.0' })
		);
		await result;
		const [url, init] = doFetch.mock.calls[0]!;
		expect(url).toBe('https://home.example/api/version');
		expect(init?.headers).toEqual({});
	});

	it.each([
		['another program', async () => Response.json({ app: 'Other' })],
		['an empty answer', async () => new Response(null, { status: 204 })],
		['a server without this address', async () => new Response('Not found', { status: 404 })]
	])('refuses %s', async (_, answer) => {
		expect(await message(check(answer).result)).toBe(
			'There is no MoneyTracker server at this address.'
		);
	});

	it.each([
		['is off', () => Promise.reject(new TypeError('Failed to fetch'))],
		['is stopped behind its proxy', async () => new Response('Bad gateway', { status: 502 })]
	])('says when the server %s', async (_, answer) => {
		expect(await message(check(answer).result)).toBe("Can't reach the server.");
	});
});
