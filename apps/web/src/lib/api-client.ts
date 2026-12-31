import {
  API_PREFIX,
  ApiErrorBodySchema,
  endpoints,
  type FieldError,
} from "@shopverse/shared-types";
import axios, { AxiosError, type AxiosRequestConfig } from "axios";

// The ONE place the app talks HTTP. Features never import axios directly;
// they call apiClient.get/post/... so cookies, JSON, errors and the
// 401 → refresh → retry flow are handled the same way everywhere.

// Our own per-request options, added to axios' config type
// ("module augmentation": TypeScript merges this into axios' interface).
declare module "axios" {
  interface AxiosRequestConfig {
    // A 401 from this request means "wrong credentials", not "token
    // expired": don't try to refresh (login, register, the refresh itself).
    skipAuthRefresh?: boolean;
    // Internal: this request is already the retry after a refresh.
    // Never refresh twice for the same request (no infinite loop).
    _retried?: boolean;
  }
}

// One axios instance with our defaults. Every request goes to the same
// origin: "/api/..." → the gateway (Docker) or the Vite dev proxy (pnpm dev).
// Same origin = the browser sends our httpOnly cookies automatically,
// so we do NOT need `withCredentials: true` (that's for cross-origin calls).
const http = axios.create({
  baseURL: API_PREFIX,
  timeout: 10_000, // fail instead of hanging forever if a service is stuck
  headers: { Accept: "application/json" },
});

// Thrown for every failed request, so components can do
// `if (error instanceof ApiError && error.code === "CONFLICT")`.
export class ApiError extends Error {
  readonly status: number; // HTTP status, 0 = no response from a server
  readonly code: string;
  readonly details?: FieldError[]; // only on VALIDATION_ERROR
  readonly requestId?: string; // missing when no server answered (status 0)
  readonly retryAfterSeconds?: number; // only on 429: how long to wait

  constructor(
    status: number,
    code: string,
    message: string,
    details?: FieldError[],
    requestId?: string,
    retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
    this.requestId = requestId;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

// "Retry-After: 42" → 42. The header may also be missing or hold a date;
// then we don't know the seconds.
function parseRetryAfter(header: unknown): number | undefined {
  const seconds = Number(header);
  return Number.isInteger(seconds) && seconds > 0 ? seconds : undefined;
}

// Turn whatever axios threw into our ApiError.
function toApiError(error: unknown): ApiError {
  if (error instanceof AxiosError) {
    // The server answered with a non-2xx status.
    if (error.response) {
      // Our services always send JSON errors, but a proxy/CDN might send HTML,
      // so validate the body instead of trusting it.
      const parsed = ApiErrorBodySchema.safeParse(error.response.data);
      if (parsed.success) {
        const { code, message, details, requestId } = parsed.data.error;
        return new ApiError(
          error.response.status,
          code,
          message,
          details,
          requestId,
          parseRetryAfter(error.response.headers["retry-after"]),
        );
      }
      return new ApiError(
        error.response.status,
        "HTTP_ERROR",
        `Request failed with status ${error.response.status}`,
      );
    }
    // No response at all: timeout, offline, DNS, server down.
    if (
      error.code === AxiosError.ECONNABORTED ||
      error.code === AxiosError.ETIMEDOUT
    ) {
      return new ApiError(0, "TIMEOUT", "The server took too long to respond");
    }
    return new ApiError(0, "NETWORK_ERROR", "Could not reach the server");
  }
  return new ApiError(0, "UNKNOWN_ERROR", "Something went wrong");
}

// ── Session expired ──────────────────────────────────────────────────────
// lib/ must not import features (one-way imports), but "the session is
// gone" means the AUTH feature must forget the user. So the api-client only
// announces it, and the app plugs in what should happen (app/providers.tsx).
// This is "dependency inversion": low-level code calls a function that
// higher-level code hands to it.
type SessionExpiredHandler = () => void;
let onSessionExpired: SessionExpiredHandler | null = null;

export function setSessionExpiredHandler(
  handler: SessionExpiredHandler | null,
): void {
  onSessionExpired = handler;
}

// ── Refresh (single flight) ──────────────────────────────────────────────
// Refresh tokens are SINGLE-USE (the server rotates them). If 3 requests get
// a 401 at the same time and each called /refresh, the first would win and
// the other 2 would send an already-used token → 401 → logged out.
// So all of them wait for the SAME refresh promise.
let refreshPromise: Promise<void> | null = null;

function refreshSession(): Promise<void> {
  refreshPromise ??= http
    .post(endpoints.users.refresh, undefined, { skipAuthRefresh: true })
    .then(() => undefined) // the new cookies are set by the browser
    .finally(() => {
      refreshPromise = null; // the next expiry starts a new refresh
    });
  return refreshPromise;
}

// Should this failed request trigger a refresh + retry?
function shouldRefresh(error: AxiosError): boolean {
  const config = error.config;
  return (
    error.response?.status === 401 &&
    config !== undefined &&
    !config.skipAuthRefresh &&
    !config._retried
  );
}

// Response interceptor: runs on every response before our code sees it.
// Success → pass through. 401 → refresh once, retry once. Other errors →
// convert to ApiError.
http.interceptors.response.use(
  (response) => response,
  async (error: unknown) => {
    // A cancelled request (TanStack Query aborted it) must stay a cancel,
    // not become an error message on screen.
    if (axios.isCancel(error)) throw error;

    if (error instanceof AxiosError && error.config && shouldRefresh(error)) {
      const original = error.config;
      original._retried = true;

      try {
        await refreshSession();
      } catch (refreshError) {
        // Refresh said 401: the refresh token is missing/expired/used, so
        // the session is really over. Tell the app, then fail with the
        // ORIGINAL 401 (e.g. getMe turns it into "logged out").
        if (refreshError instanceof ApiError && refreshError.status === 401) {
          onSessionExpired?.();
          throw toApiError(error);
        }
        // Network down / 5xx: we DON'T know the session is over, so don't
        // log the user out; show the real problem instead.
        throw refreshError;
      }

      // New access cookie is in place: send the original request again.
      // It goes through this interceptor again, but `_retried` stops a loop.
      return http(original);
    }

    throw toApiError(error);
  },
);

// Options features may pass: query params, the AbortSignal from TanStack
// Query, and skipAuthRefresh for endpoints where 401 means "wrong password".
type RequestOptions = Pick<
  AxiosRequestConfig,
  "params" | "signal" | "skipAuthRefresh"
>;

// Thin wrappers that return the response body (`.data`) directly,
// so features write `apiClient.get<Product>(...)`, not `(await ...).data`.
export const apiClient = {
  get: async <T>(url: string, options?: RequestOptions): Promise<T> =>
    (await http.get<T>(url, options)).data,
  post: async <T>(
    url: string,
    body?: unknown,
    options?: RequestOptions,
  ): Promise<T> => (await http.post<T>(url, body, options)).data,
  patch: async <T>(
    url: string,
    body?: unknown,
    options?: RequestOptions,
  ): Promise<T> => (await http.patch<T>(url, body, options)).data,
  delete: async <T>(url: string, options?: RequestOptions): Promise<T> =>
    (await http.delete<T>(url, options)).data,
};
