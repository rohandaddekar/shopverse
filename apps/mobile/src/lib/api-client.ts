import {
  ApiErrorBodySchema,
  CLIENT_HEADER,
  endpoints,
  type FieldError,
  type ItemResponse,
  MOBILE_CLIENT,
  type MobileAuthSession,
  type RefreshTokenBody,
} from "@shopverse/shared-types";
import axios, { AxiosError, type AxiosRequestConfig } from "axios";

import { env } from "@/config/env";
import { clearTokens, getTokens, saveTokens } from "@/lib/secure-storage";

// The ONE place the mobile app talks HTTP (same role as web's api-client).
// Features never import axios; they call apiClient.get/post/...
// Differences to web: a full baseURL (a phone has no "same origin"), and no
// cookies: we attach the access token ourselves and refresh it ourselves.

// Our own per-request options, added to axios' config type (module
// augmentation, same idea as web).
declare module "axios" {
  interface AxiosRequestConfig {
    // A 401 from this request means "wrong credentials" (login, register) or
    // must not rotate tokens (refresh, logout): don't try to refresh.
    skipAuthRefresh?: boolean;
    // Internal: this request is already the retry after a refresh.
    _retried?: boolean;
    // Internal: the access token this request was sent with (set by the
    // request interceptor). Lets a late 401 see "someone already refreshed".
    _sentAccessToken?: string;
  }
}

// One axios instance with our defaults. On the phone, "localhost:8080" is
// the laptop's gateway thanks to `adb reverse tcp:8080 tcp:8080`.
const http = axios.create({
  baseURL: env.EXPO_PUBLIC_API_URL,
  timeout: 10_000, // fail instead of hanging forever (mobile networks drop)
  headers: {
    Accept: "application/json",
    // Tells user-service to put the tokens in the JSON body, not in cookies.
    [CLIENT_HEADER]: MOBILE_CLIENT,
  },
});

// Request interceptor: runs before every request. The browser attaches web's
// cookie by itself; here WE attach the access token.
http.interceptors.request.use(async (config) => {
  const tokens = await getTokens();
  if (tokens) {
    config.headers.set("Authorization", `Bearer ${tokens.accessToken}`);
    config._sentAccessToken = tokens.accessToken;
  }
  return config;
});

// Thrown for every failed request (same class as web; duplicated on purpose,
// see "UI is never shared" in CLAUDE.md: extract a shared package only when
// keeping two copies in sync starts to hurt).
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
      // Validate the body instead of trusting it (a proxy might send HTML).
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
    // No response at all: timeout, no network, gateway down, adb reverse missing.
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
// Same dependency inversion as web: lib/ can't import the auth feature, so
// it only announces "the session is over" and the app plugs in the reaction
// (root _layout.tsx).
type SessionExpiredHandler = () => void;
let onSessionExpired: SessionExpiredHandler | null = null;

export function setSessionExpiredHandler(
  handler: SessionExpiredHandler | null,
): void {
  onSessionExpired = handler;
}

// ── Refresh (single flight) ──────────────────────────────────────────────
// Refresh tokens are single-use (rotated on every refresh). 3 parallel 401s
// must share ONE refresh call, otherwise 2 of them send a used token → 401.
let refreshPromise: Promise<void> | null = null;

async function doRefresh(): Promise<void> {
  const tokens = await getTokens();
  // Logged out in the meantime (e.g. logout while a request was in flight).
  if (!tokens) throw new ApiError(401, "UNAUTHORIZED", "Not logged in");

  // Different from web: the refresh token travels in the body, and the new
  // tokens come back in the body; WE store them (web: the browser does).
  const body: RefreshTokenBody = { refreshToken: tokens.refreshToken };
  const response = await http.post<ItemResponse<MobileAuthSession>>(
    endpoints.users.refresh,
    body,
    { skipAuthRefresh: true },
  );
  const { accessToken, refreshToken } = response.data.data;
  await saveTokens({ accessToken, refreshToken });
}

function refreshSession(): Promise<void> {
  refreshPromise ??= doRefresh().finally(() => {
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
    !config._retried &&
    // Sent without a token (guest): a refresh can't help.
    config._sentAccessToken !== undefined
  );
}

// Response interceptor: success passes through. 401 → refresh once, retry
// once. Every other failure becomes an ApiError.
http.interceptors.response.use(
  (response) => response,
  async (error: unknown) => {
    // A cancelled request (TanStack Query aborted it) must stay a cancel.
    if (axios.isCancel(error)) throw error;

    if (error instanceof AxiosError && error.config && shouldRefresh(error)) {
      const original = error.config;
      original._retried = true;

      // This request may have been sent with the OLD token while another
      // request already finished a refresh. Then the stored token is newer
      // than the one we sent: just retry, don't refresh a second time.
      const current = await getTokens();
      const alreadyRefreshed =
        current !== null && current.accessToken !== original._sentAccessToken;

      if (!alreadyRefreshed) {
        try {
          await refreshSession();
        } catch (refreshError) {
          // Refresh said 401: the refresh token is expired/used/revoked, the
          // session is really over. Delete the dead tokens, tell the app,
          // fail with the ORIGINAL 401 (getMe turns it into "logged out").
          if (refreshError instanceof ApiError && refreshError.status === 401) {
            await clearTokens();
            onSessionExpired?.();
            throw toApiError(error);
          }
          // Network down / 5xx: we DON'T know the session is over. Keep the
          // tokens (the next try may work) and show the real problem.
          throw refreshError;
        }
      }

      // Send the original request again. The request interceptor attaches
      // the NEW access token; `_retried` stops a second refresh.
      return http(original);
    }

    throw toApiError(error);
  },
);

// Options features may pass: query params, TanStack Query's AbortSignal,
// and skipAuthRefresh for endpoints where a 401 must not refresh.
type RequestOptions = Pick<
  AxiosRequestConfig,
  "params" | "signal" | "skipAuthRefresh"
>;

// Thin wrappers that return the response body (`.data`) directly.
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
