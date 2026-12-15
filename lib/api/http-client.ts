import axios, {
  type AxiosInstance,
  type AxiosError,
  type AxiosRequestConfig,
  type AxiosResponse,
} from "axios";

/** Exponential backoff: delay, delay*2, delay*4, ... */
export type RetryOptions = { retries: number; delay: number };

export type HttpClientConfig = {
  baseUrl: string;
  /** Default retry policy for GET; writes default to no retry — see retryFor(). */
  retryOptions?: RetryOptions;
  /** Native: lazily reads the current profile's token on every request. */
  getAuthToken?: () => string | null;
  /** Called when the server returns 401. No-op if not provided. */
  onUnauthorized?: () => void;
};

/** A GET's filter/pagination/sort options — e.g. `{ query: "jane", page: 2 }`.
 * `undefined` and `""` values are left out of the querystring entirely
 * (an absent key, not a param sent as empty) — matches how every backend
 * list handler treats an omitted filter (see `pkg/listquery.ParseParams`
 * and each module's own `ListFilters`, which only ever check `!= ""`). */
export type QueryParams = Record<string, string | number | boolean | undefined>;

type RequestOpts = {
  retry?: Partial<RetryOptions>;
  signal?: AbortSignal;
  params?: QueryParams;
};

const DEFAULT_RETRY: RetryOptions = { retries: 2, delay: 300 };
const NO_RETRY: RetryOptions = { retries: 0, delay: 0 };

/** Turns a `QueryParams` object into a `?key=value&...` suffix — `""` when
 * `params` is unset or every value is `undefined`/`""`. */
function buildQueryString(params?: QueryParams): string {
  if (!params) return "";
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") continue;
    search.set(key, String(value));
  }
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}

/**
 * Thrown by every HttpClient method. statusCode is null for network/unreachable
 * failures (no response at all) and set when the backend responded but rejected
 * the request — callers branch on this to show "can't reach server" vs a
 * specific rejection message, since there is no more silent fallback path.
 */
export class SDKError extends Error {
  readonly statusCode: number | null;
  readonly errorDetails?: unknown;

  constructor(
    message: string,
    statusCode: number | null,
    errorDetails?: unknown,
  ) {
    super(message);
    this.name = "SDKError";
    this.statusCode = statusCode;
    this.errorDetails = errorDetails;
    Object.setPrototypeOf(this, SDKError.prototype);
  }

  static fromAxiosError(err: AxiosError): SDKError {
    if (!err.response) {
      return new SDKError(
        "Can't reach this server. Check the URL and try again.",
        null,
      );
    }
    const body = err.response.data as
      | { error?: string; message?: string }
      | undefined;
    const message =
      body?.error ?? body?.message ?? `Request failed (${err.response.status})`;
    return new SDKError(message, err.response.status, body);
  }
}

function delayMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class HttpClient {
  private readonly axiosInstance: AxiosInstance;
  private readonly defaultRetry: RetryOptions;
  /**
   * Mutable so session-client can attach/update the handler on a cached
   * instance — the interceptor always reads this.onUnauthorized at call time.
   */
  public onUnauthorized: (() => void) | undefined;

  constructor(config: HttpClientConfig) {
    this.defaultRetry = config.retryOptions ?? DEFAULT_RETRY;
    this.onUnauthorized = config.onUnauthorized;
    this.axiosInstance = axios.create({
      baseURL: config.baseUrl,
      headers: { "Content-Type": "application/json" },
    });

    if (config.getAuthToken) {
      const getAuthToken = config.getAuthToken;
      this.axiosInstance.interceptors.request.use((req) => {
        const token = getAuthToken();
        if (token) {
          req.headers.set("Authorization", `Bearer ${token}`);
        }
        return req;
      });
    }

    this.axiosInstance.interceptors.response.use(
      (res) => res,
      (err) => {
        if (axios.isAxiosError(err) && err.response) {
          console.warn(
            `[HttpClient] ${err.config?.method?.toUpperCase()} ${err.config?.url} → ${err.response.status}`,
          );
          if (err.response.status === 401) {
            this.onUnauthorized?.();
          }
        }
        return Promise.reject(
          axios.isAxiosError(err) ? SDKError.fromAxiosError(err) : err,
        );
      },
    );
  }

  async get<T>(path: string, opts?: RequestOpts): Promise<T> {
    return await this.request<T>(
      {
        method: "get",
        url: path + buildQueryString(opts?.params),
        signal: opts?.signal,
      },
      this.retryFor(opts, this.defaultRetry),
    ).then((res) => res.data);
  }

  async post<T>(path: string, body?: unknown, opts?: RequestOpts): Promise<T> {
    return await this.request<T>(
      { method: "post", url: path, data: body, signal: opts?.signal },
      this.retryFor(opts, NO_RETRY),
    ).then((res) => res.data);
  }

  async put<T>(path: string, body?: unknown, opts?: RequestOpts): Promise<T> {
    return await this.request<T>(
      { method: "put", url: path, data: body, signal: opts?.signal },
      this.retryFor(opts, NO_RETRY),
    ).then((res) => res.data);
  }

  async delete<T>(path: string, opts?: RequestOpts): Promise<T> {
    return await this.request<T>(
      {
        method: "delete",
        url: path + buildQueryString(opts?.params),
        signal: opts?.signal,
      },
      this.retryFor(opts, NO_RETRY),
    ).then((res) => res.data);
  }

  /** Multipart upload (never retried — a re-sent upload duplicates the
   * file). `onProgress` gets 0–1 as the body goes out. The JSON default
   * Content-Type is dropped so the runtime writes the multipart boundary. */
  async upload<T>(
    path: string,
    form: FormData,
    opts?: { signal?: AbortSignal; onProgress?: (fraction: number) => void },
  ): Promise<T> {
    return await this.request<T>({
      method: "post",
      url: path,
      data: form,
      signal: opts?.signal,
      headers: { "Content-Type": "multipart/form-data" },
      transformRequest: (data) => data,
      onUploadProgress: (e) => {
        if (e.total) opts?.onProgress?.(e.loaded / e.total);
      },
    }).then((res) => res.data);
  }

  /** Escape hatch for callers that need the full AxiosResponse (status, headers, data). */
  async request<T>(
    config: AxiosRequestConfig,
    retry: RetryOptions = NO_RETRY,
  ): Promise<AxiosResponse<T>> {
    return await this.retryRequest<T>(
      () => this.axiosInstance.request<T>(config),
      retry,
    );
  }

  private retryFor(
    opts: RequestOpts | undefined,
    fallback: RetryOptions,
  ): RetryOptions {
    return { ...fallback, ...opts?.retry };
  }

  private async retryRequest<T>(
    fn: () => Promise<AxiosResponse<T>>,
    retry: RetryOptions,
  ): Promise<AxiosResponse<T>> {
    let attempt = 0;
    for (;;) {
      try {
        return await fn();
      } catch (err) {
        // Never retry 4xx client errors — the server has definitively rejected
        // the request and retrying will always produce the same result.
        const isClientError =
          err instanceof SDKError &&
          err.statusCode !== null &&
          err.statusCode >= 400 &&
          err.statusCode < 500;
        if (attempt >= retry.retries || isClientError) {
          throw axios.isAxiosError(err) ? SDKError.fromAxiosError(err) : err;
        }
        await delayMs(retry.delay * 2 ** attempt);
        attempt += 1;
      }
    }
  }
}
