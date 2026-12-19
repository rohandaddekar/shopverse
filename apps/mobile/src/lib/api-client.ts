import {
  ApiErrorBodySchema,
  CLIENT_HEADER,
  type FieldError,
  MOBILE_CLIENT,
} from "@shopverse/shared-types";
import axios, { AxiosError, type AxiosRequestConfig } from "axios";

import { env } from "@/config/env";
import { getTokens } from "@/lib/secure-storage";

// The ONE place the mobile app talks HTTP (same role as web's api-client).
// Features never import axios; they call apiClient.get/post/...
// Differences to web: a full baseURL (a phone has no "same origin"), and no
// cookies: we attach the access token ourselves (401 → refresh comes in M9).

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

  constructor(
    status: number,
    code: string,
    message: string,
    details?: FieldError[],
    requestId?: string,
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
    this.requestId = requestId;
  }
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

// Response interceptor: success passes through, every failure becomes an
// ApiError. (M9 adds the 401 → refresh → retry logic here, like web.)
http.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    // A cancelled request (TanStack Query aborted it) must stay a cancel.
    if (axios.isCancel(error)) throw error;
    throw toApiError(error);
  },
);

// Options features may pass: query params and TanStack Query's AbortSignal.
type RequestOptions = Pick<AxiosRequestConfig, "params" | "signal">;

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
