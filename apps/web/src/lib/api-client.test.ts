import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { ApiError, apiClient, setSessionExpiredHandler } from "./api-client";

// MSW intercepts the HTTP requests axios makes and answers them from these
// handlers: the REAL api-client code runs, only the network is fake.
const server = setupServer();

beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
afterEach(() => {
  server.resetHandlers();
  setSessionExpiredHandler(null);
});
afterAll(() => server.close());

const errorBody = (code: string, message: string) => ({
  error: { code, message, requestId: "test-request-id" },
});

// A fake backend whose access token has expired: /api/products answers 401
// until /api/users/refresh has been called once.
function expiredSessionBackend(
  refresh: () => Response = () => new HttpResponse(null, { status: 204 }),
) {
  let refreshed = false;
  const calls = { refresh: 0, products: 0 };

  server.use(
    http.post("*/api/users/refresh", () => {
      calls.refresh += 1;
      const response = refresh();
      if (response.ok) refreshed = true;
      return response;
    }),
    http.get("*/api/products", () => {
      calls.products += 1;
      return refreshed
        ? HttpResponse.json({ data: [] })
        : HttpResponse.json(errorBody("UNAUTHORIZED", "Token expired"), {
            status: 401,
          });
    }),
  );

  return calls;
}

describe("api-client: 401 → refresh → retry", () => {
  it("refreshes ONCE for 3 parallel 401s, then retries all 3", async () => {
    const calls = expiredSessionBackend();

    const results = await Promise.all([
      apiClient.get("/products"),
      apiClient.get("/products"),
      apiClient.get("/products"),
    ]);

    expect(results).toEqual([{ data: [] }, { data: [] }, { data: [] }]);
    expect(calls.refresh).toBe(1); // single flight: refresh tokens are single-use
    expect(calls.products).toBe(6); // 3 first tries (401) + 3 retries (200)
  });

  it("ends the session when the refresh itself returns 401", async () => {
    const onSessionExpired = vi.fn();
    setSessionExpiredHandler(onSessionExpired);
    expiredSessionBackend(() =>
      HttpResponse.json(errorBody("UNAUTHORIZED", "Refresh token expired"), {
        status: 401,
      }),
    );

    const error = await apiClient.get("/products").catch((e: unknown) => e);

    expect(onSessionExpired).toHaveBeenCalledOnce();
    // The caller gets the ORIGINAL 401 (getMe turns it into "logged out").
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 401, message: "Token expired" });
  });

  it("does NOT end the session when the refresh fails with 5xx", async () => {
    const onSessionExpired = vi.fn();
    setSessionExpiredHandler(onSessionExpired);
    expiredSessionBackend(() =>
      HttpResponse.json(errorBody("INTERNAL_ERROR", "Something went wrong"), {
        status: 500,
      }),
    );

    const error = await apiClient.get("/products").catch((e: unknown) => e);

    expect(onSessionExpired).not.toHaveBeenCalled();
    expect(error).toMatchObject({ status: 500, code: "INTERNAL_ERROR" });
  });

  it("retries only once: a second 401 after a refresh is returned as is", async () => {
    let refreshCalls = 0;
    server.use(
      http.post("*/api/users/refresh", () => {
        refreshCalls += 1;
        return new HttpResponse(null, { status: 204 });
      }),
      // This endpoint answers 401 forever.
      http.get("*/api/products", () =>
        HttpResponse.json(errorBody("UNAUTHORIZED", "Still no"), {
          status: 401,
        }),
      ),
    );

    const error = await apiClient.get("/products").catch((e: unknown) => e);

    expect(refreshCalls).toBe(1); // no infinite refresh loop
    expect(error).toMatchObject({ status: 401 });
  });

  it("never refreshes for skipAuthRefresh requests (e.g. wrong password)", async () => {
    let refreshCalls = 0;
    server.use(
      http.post("*/api/users/refresh", () => {
        refreshCalls += 1;
        return new HttpResponse(null, { status: 204 });
      }),
      http.post("*/api/users/login", () =>
        HttpResponse.json(
          errorBody("UNAUTHORIZED", "Invalid email or password"),
          { status: 401 },
        ),
      ),
    );

    const error = await apiClient
      .post(
        "/users/login",
        { email: "a@b.c", password: "wrong" },
        {
          skipAuthRefresh: true,
        },
      )
      .catch((e: unknown) => e);

    expect(refreshCalls).toBe(0);
    expect(error).toMatchObject({
      status: 401,
      message: "Invalid email or password",
    });
  });
});
