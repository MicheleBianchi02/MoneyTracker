export class ApiError extends Error {
	readonly status: number; // 0 = no usable answer from the server
	readonly code: string;

	constructor(status: number, code: string, message: string) {
		super(message);
		this.name = 'ApiError';
		this.status = status;
		this.code = code;
	}
}

export type ClientOptions = {
	baseUrl: string;
	getToken: () => string | null;
	onUnauthorized: () => void;
	fetch?: typeof fetch;
};

export type RequestOptions = {
	/** Empty, null and undefined values are left out. */
	query?: Record<string, string | number | boolean | null | undefined>;
	json?: unknown;
	form?: Record<string, string>;
	/** Set to true where 401 means "wrong password", not "session expired". */
	keepSessionOn401?: boolean;
	timeoutMs?: number;
};

export type Client = ReturnType<typeof createClient>;

/** Never retries: repeating a save could create a duplicate. */
export function createClient(options: ClientOptions) {
	const doFetch: typeof fetch = options.fetch ?? ((input, init) => globalThis.fetch(input, init));

	return async function request<T>(
		method: 'GET' | 'POST' | 'PUT' | 'DELETE',
		path: string,
		{ query, json, form, keepSessionOn401 = false, timeoutMs = 20_000 }: RequestOptions = {}
	): Promise<T> {
		const params = new URLSearchParams();
		for (const [key, value] of Object.entries(query ?? {})) {
			if (value !== undefined && value !== null && value !== '') params.set(key, String(value));
		}
		const search = params.toString();

		const headers: Record<string, string> = {};
		const token = options.getToken();
		if (token) headers.Authorization = `Bearer ${token}`;

		let body: BodyInit | undefined;
		if (form) {
			body = new URLSearchParams(form); // sets its own content type
		} else if (json !== undefined) {
			headers['Content-Type'] = 'application/json';
			body = JSON.stringify(json);
		}

		let response: Response;
		let text: string;
		try {
			response = await doFetch(`${options.baseUrl}${path}${search && `?${search}`}`, {
				method,
				headers,
				body,
				signal: AbortSignal.timeout(timeoutMs)
			});
			text = await response.text();
		} catch (cause) {
			const timedOut = cause instanceof DOMException && cause.name === 'TimeoutError';
			throw new ApiError(0, timedOut ? 'TIMEOUT' : 'NETWORK', 'No answer from the server');
		}

		let data: unknown;
		let isJson = true;
		try {
			data = text ? JSON.parse(text) : undefined;
		} catch {
			isJson = false; // for example an error page from the proxy
		}

		if (response.ok) {
			if (!isJson) throw new ApiError(0, 'NETWORK', 'The answer is not from the backend');
			return data as T;
		}

		// Only the current session can expire: not a failed login, and not a session
		// that another request has already closed or replaced.
		if (response.status === 401 && token && !keepSessionOn401 && options.getToken() === token) {
			options.onUnauthorized();
		}

		const error = (data ?? {}) as { code?: string; message?: string };
		const fallback = response.status === 422 ? 'VALIDATION' : 'UNKNOWN';
		throw new ApiError(
			response.status,
			error.code ?? fallback,
			error.message ?? `HTTP ${response.status}`
		);
	};
}
