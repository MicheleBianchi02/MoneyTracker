import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, createClient, type RequestOptions } from '../../src/index.ts';

let token: string | null;
const fetchMock = vi.fn<typeof fetch>();
const onUnauthorized = vi.fn(() => {
	token = null;
});
const request = createClient({
	baseUrl: '/api',
	getToken: () => token,
	onUnauthorized,
	fetch: fetchMock
});

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
const unauthorized = () => json(401, { message: 'Unauthorized', code: 'UNAUTHORIZED' });
const failure = async (options?: RequestOptions) => {
	const error: unknown = await request('GET', '/x/', options).catch((cause: unknown) => cause);
	expect(error).toBeInstanceOf(ApiError);
	return error as ApiError;
};

beforeEach(() => {
	token = 'abc';
	fetchMock.mockReset();
	onUnauthorized.mockClear();
});

describe('requests', () => {
	it('sends the token and the query, without empty values', async () => {
		fetchMock.mockResolvedValue(json(200, { ok: true }));
		const query = { year: 2026, a: undefined, b: null, c: '', offset: 0, on: false, name: 'à & b' };
		expect(await request('GET', '/x/', { query })).toEqual({ ok: true });
		const [url, init] = fetchMock.mock.calls[0]!;
		expect(url).toBe('/api/x/?year=2026&offset=0&on=false&name=%C3%A0+%26+b');
		expect(init?.headers).toEqual({ Authorization: 'Bearer abc' });
	});

	it('sends JSON, including a bare string', async () => {
		fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
		await request('POST', '/x/', { json: 'USD' });
		const [url, init] = fetchMock.mock.calls[0]!;
		expect(url).toBe('/api/x/');
		expect(init?.body).toBe('"USD"');
		expect(init?.headers).toMatchObject({ 'Content-Type': 'application/json' });
	});

	it('sends forms, and no token when there is none', async () => {
		token = null;
		fetchMock.mockResolvedValue(json(200, {}));
		await request('POST', '/token', { form: { username: 'a b' } });
		const init = fetchMock.mock.calls[0]![1];
		expect(String(init?.body)).toBe('username=a+b');
		expect(init?.headers).toEqual({});
	});

	it('returns undefined for a 204', async () => {
		fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
		expect(await request('DELETE', '/x/1')).toBeUndefined();
	});
});

describe('errors', () => {
	it.each([
		[404, { message: 'No', code: 'CATEGORY_NOT_FOUND' }, 'CATEGORY_NOT_FOUND'],
		[422, { detail: [{ loc: ['query'], msg: 'Field required', type: 'missing' }] }, 'VALIDATION'],
		[404, { detail: 'Not Found' }, 'UNKNOWN']
	])('reads a %d with body %j', async (status, body, code) => {
		fetchMock.mockResolvedValue(json(status, body));
		expect(await failure()).toMatchObject({ status, code });
	});

	it('survives an error page that is not JSON', async () => {
		fetchMock.mockResolvedValue(new Response('<h1>Bad gateway</h1>', { status: 502 }));
		expect(await failure()).toMatchObject({ status: 502, code: 'UNKNOWN' });
	});

	it('does not accept a web page as a successful answer', async () => {
		fetchMock.mockResolvedValue(new Response('<!doctype html>', { status: 200 }));
		expect(await failure()).toMatchObject({ status: 0, code: 'NETWORK' });
	});

	it('reports a network failure and never retries', async () => {
		fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
		expect(await failure()).toMatchObject({ status: 0, code: 'NETWORK' });
		expect(fetchMock).toHaveBeenCalledTimes(1);
	});

	it('gives up after the timeout', async () => {
		fetchMock.mockImplementation(
			(_input, init) =>
				new Promise((_resolve, reject) => {
					const signal = init!.signal!;
					signal.addEventListener('abort', () => reject(signal.reason as Error));
				})
		);
		expect(await failure({ timeoutMs: 5 })).toMatchObject({ status: 0, code: 'TIMEOUT' });
	});
});

describe('401', () => {
	it('closes the session', async () => {
		fetchMock.mockResolvedValue(unauthorized());
		expect(await failure()).toMatchObject({ status: 401, code: 'UNAUTHORIZED' });
		expect(onUnauthorized).toHaveBeenCalledTimes(1);
	});

	it('keeps the session when it means "wrong password"', async () => {
		fetchMock.mockResolvedValue(unauthorized());
		await failure({ keepSessionOn401: true });
		expect(onUnauthorized).not.toHaveBeenCalled();
	});

	it('does nothing for a failed login', async () => {
		token = null;
		fetchMock.mockResolvedValue(unauthorized());
		await failure();
		expect(onUnauthorized).not.toHaveBeenCalled();
	});

	it('closes the session once when several requests fail together', async () => {
		fetchMock.mockImplementation(() => Promise.resolve(unauthorized()));
		await Promise.all([failure(), failure(), failure()]);
		expect(onUnauthorized).toHaveBeenCalledTimes(1);
	});

	it('does not close a newer session', async () => {
		fetchMock.mockImplementation(() => {
			token = 'new';
			return Promise.resolve(unauthorized());
		});
		await failure();
		expect(onUnauthorized).not.toHaveBeenCalled();
	});
});
