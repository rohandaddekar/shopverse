import axios, { AxiosError, type AxiosRequestConfig } from "axios";
import { ApiErrorBodySchema, type FieldError } from "@shopverse/shared-types";

// The ONE place the app talks HTTP. Features never import axios directly;
// they call apiClient.get/post/... so cookies, JSON and errors are handled
// the same way everywhere. (9h adds the 401 → refresh → retry interceptor here.)

// One axios instance with our defaults. Every request goes to the same
// origin: "/api/..." → the gateway (Docker) or the Vite dev proxy (pnpm dev).
// Same origin = the browser sends our httpOnly cookies automatically,
// so we do NOT need `withCredentials: true` (that's for cross-origin calls).
const http = axios.create({
  baseURL: "/api",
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

// Response interceptor: runs on every response before our code sees it.
// Success → pass through. Error → convert to ApiError.
http.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    // A cancelled request (TanStack Query aborted it) must stay a cancel,
    // not become an error message on screen.
    if (axios.isCancel(error)) return Promise.reject(error);
    return Promise.reject(toApiError(error));
  },
);

// Options features may pass: query params and the AbortSignal from TanStack Query.
type RequestOptions = Pick<AxiosRequestConfig, "params" | "signal">;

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
