import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";

// MSW answers the HTTP requests axios makes: the REAL app code runs, only
// the network is fake. Started and reset in setup.ts; each test adds its own
// answers with server.use(...).
export const server = setupServer();

// The error body every service sends (see ApiErrorBodySchema).
export function errorResponse(
  status: number,
  code: string,
  details?: { field: string; message: string }[],
) {
  return HttpResponse.json(
    {
      error: {
        code,
        message: `Message for developers: ${code}`,
        details,
        requestId: "test-request-id",
      },
    },
    { status },
  );
}

// "Nobody is logged in": /me says 401, and so does the refresh that the
// api-client tries next.
export function guestBackend() {
  server.use(
    http.get("*/api/users/me", () => errorResponse(401, "UNAUTHORIZED")),
    http.post("*/api/users/refresh", () => errorResponse(401, "UNAUTHORIZED")),
  );
}
