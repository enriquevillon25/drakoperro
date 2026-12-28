export type Decoder<T> = (input: unknown) => T;
export type FetchPort = typeof fetch;
export interface HttpRequestOptions {
  readonly method?: 'GET' | 'POST' | 'PATCH';
  readonly body?: unknown;
  readonly signal?: AbortSignal;
  readonly acceptErrorResponse?: boolean;
}

export class ApiError extends Error {
  constructor(
    readonly reason: 'network' | 'invalid-response' | 'http',
    readonly status: number | null = null,
  ) {
    super('No se pudo completar la solicitud.');
    this.name = 'ApiError';
  }
}

/** Transporte del navegador. Los DTOs se validan al cruzar la frontera HTTP. */
export class HttpClient {
  constructor(private readonly send: FetchPort = (input, options) => fetch(input, options)) {}

  async request<T>(path: string, decode: Decoder<T>, options: HttpRequestOptions = {}): Promise<T> {
    if (!path.startsWith('/api/') || path.includes('://')) throw new ApiError('http');
    const controller = new AbortController();
    const cancel = () => controller.abort(options.signal?.reason);
    if (options.signal?.aborted) cancel();
    else options.signal?.addEventListener('abort', cancel, { once: true });
    const timer = setTimeout(() => controller.abort(), 12_000);
    try {
      return await this.perform(path, decode, options, controller.signal);
    } finally {
      clearTimeout(timer);
      options.signal?.removeEventListener('abort', cancel);
    }
  }

  private async perform<T>(
    path: string,
    decode: Decoder<T>,
    options: HttpRequestOptions,
    signal: AbortSignal,
  ): Promise<T> {
    let response: Response;
    try {
      response = await this.send(path, {
        method: options.method ?? 'GET',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: {
          Accept: 'application/json',
          ...(options.body === undefined ? {} : { 'Content-Type': 'application/json' }),
        },
        ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
        signal,
      });
    } catch (error: unknown) {
      if (options.signal?.aborted) throw error;
      throw new ApiError('network');
    }
    if (!response.ok && !options.acceptErrorResponse) throw new ApiError('http', response.status);
    if (!response.headers.get('content-type')?.includes('application/json'))
      throw new ApiError('invalid-response', response.status);
    let body: unknown;
    try {
      body = await response.json();
    } catch {
      throw new ApiError('invalid-response', response.status);
    }
    try {
      return decode(body);
    } catch {
      throw new ApiError(response.ok ? 'invalid-response' : 'http', response.status);
    }
  }
}
