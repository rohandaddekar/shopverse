import { HttpResponse } from "msw";
import { setupServer } from "msw/node";

// MSW answers the HTTP requests axios makes: the REAL app code runs, only
// the network is fake. Started and reset in setup.ts; each test adds its own
// answers with server.use(...). (Same helpers as web's src/testing.)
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
