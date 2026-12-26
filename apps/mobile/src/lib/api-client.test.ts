import type { MobileAuthSession } from "@shopverse/shared-types";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";

import { ApiError, apiClient, setSessionExpiredHandler } from "./api-client";
import { clearTokens, getTokens, saveTokens } from "./secure-storage";

// The REAL api-client + secure-storage code runs. Only the edges are fake:
// the network (MSW) and the phone's keystore (__mocks__/expo-secure-store.ts).
const server = setupServer();

const OLD = { accessToken: "old-access", refreshToken: "old-refresh" };
const NEW = { accessToken: "new-access", refreshToken: "new-refresh" };

const session: MobileAuthSession = {
  user: { id: "u1", name: "Asha", email: "asha@example.com", role: "customer" },
  ...NEW,
};

beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
beforeEach(() => saveTokens(OLD)); // logged in, but the access token is expired
afterEach(async () => {
  server.resetHandlers();
  setSessionExpiredHandler(null);
  await clearTokens();
});
afterAll(() => server.close());

const errorResponse = (status: number, code: string, message: string) =>
  HttpResponse.json(
    { error: { code, message, requestId: "test-request-id" } },
    { status },
  );

// A fake backend: /products accepts only the NEW access token, and
// /users/refresh hands it out (or fails, if a test passes its own answer).
function fakeBackend(
  refresh: () => Response = () => HttpResponse.json({ data: session }),
) {
  const calls = { products: 0, refreshBodies: [] as unknown[] };

  server.use(
    http.post("*/api/users/refresh", async ({ request }) => {
      calls.refreshBodies.push(await request.json());
      return refresh();
    }),
    http.get("*/api/products", ({ request }) => {
      calls.products += 1;
      return request.headers.get("Authorization") ===
        `Bearer ${NEW.accessToken}`
        ? HttpResponse.json({ data: [] })
        : errorResponse(401, "UNAUTHORIZED", "Token expired");
    }),
  );

  return calls;
}

// Resolves with the error, so a test can look at it.
const failure = (promise: Promise<unknown>) =>
  promise.then(
    () => {
      throw new Error("Expected the request to fail");
    },
    (error: unknown) => error,
  );

describe("api-client: 401 → refresh → retry", () => {
  it("refreshes with the stored token, saves the new ones and retries", async () => {
    const calls = fakeBackend();

    const result = await apiClient.get("/products");

    expect(result).toEqual({ data: [] });
    expect(calls.refreshBodies).toEqual([{ refreshToken: OLD.refreshToken }]);
    expect(await getTokens()).toEqual(NEW);
  });

  it("refreshes ONCE for 3 parallel 401s, then retries all 3", async () => {
    const calls = fakeBackend();

    const results = await Promise.all([
      apiClient.get("/products"),
      apiClient.get("/products"),
      apiClient.get("/products"),
    ]);

    expect(results).toEqual([{ data: [] }, { data: [] }, { data: [] }]);
    expect(calls.refreshBodies).toHaveLength(1); // refresh tokens are single-use
    expect(calls.products).toBe(6); // 3 first tries (401) + 3 retries (200)
  });

  it("doesn't refresh again for a late 401 sent with the old token", async () => {
    const calls = fakeBackend();
    server.use(
      http.get("*/api/slow", async ({ request }) => {
        if (
          request.headers.get("Authorization") === `Bearer ${NEW.accessToken}`
        )
          return HttpResponse.json({ data: "ok" });
        // While this request is on its way, another one refreshes the tokens.
        await apiClient.get("/products");
        return errorResponse(401, "UNAUTHORIZED", "Token expired");
      }),
    );

    expect(await apiClient.get("/slow")).toEqual({ data: "ok" });
    expect(calls.refreshBodies).toHaveLength(1);
  });

  it("ends the session when the refresh itself returns 401", async () => {
    const onSessionExpired = jest.fn();
    setSessionExpiredHandler(onSessionExpired);
    fakeBackend(() =>
      errorResponse(401, "UNAUTHORIZED", "Refresh token expired"),
    );

    const error = await failure(apiClient.get("/products"));

    // The caller gets the ORIGINAL 401 (getMe turns it into "logged out").
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 401, message: "Token expired" });
    expect(onSessionExpired).toHaveBeenCalledTimes(1);
    expect(await getTokens()).toBeNull();
  });

  it.each([
    [
      "5xx",
      () => errorResponse(500, "INTERNAL_ERROR", "Something went wrong"),
      { status: 500, code: "INTERNAL_ERROR" },
    ],
    [
      "a network error",
      () => HttpResponse.error(),
      { status: 0, code: "NETWORK_ERROR" },
    ],
  ])(
    "keeps the tokens when the refresh fails with %s",
    async (_name, refresh, expected) => {
      const onSessionExpired = jest.fn();
      setSessionExpiredHandler(onSessionExpired);
      fakeBackend(refresh);

      const error = await failure(apiClient.get("/products"));

      expect(error).toMatchObject(expected);
      expect(onSessionExpired).not.toHaveBeenCalled();
      expect(await getTokens()).toEqual(OLD); // the next try may work
    },
  );

  it("retries only once: a second 401 after a refresh is returned as is", async () => {
    const calls = fakeBackend();
    let attempts = 0;
    server.use(
      http.get("*/api/products", () => {
        attempts += 1;
        // Give up after 5, so a retry loop fails this test instead of
        // running forever.
        return attempts > 5
          ? HttpResponse.json({ data: [] })
          : errorResponse(401, "UNAUTHORIZED", "Still no");
      }),
    );

    const error = await failure(apiClient.get("/products"));

    expect(error).toMatchObject({ status: 401, message: "Still no" });
    expect(attempts).toBe(2); // first try + one retry
    expect(calls.refreshBodies).toHaveLength(1); // no infinite refresh loop
  });

  it("never refreshes for a guest (no token was sent)", async () => {
    await clearTokens();
    const onSessionExpired = jest.fn();
    setSessionExpiredHandler(onSessionExpired);
    const calls = fakeBackend();

    const error = await failure(apiClient.get("/products"));

    expect(error).toMatchObject({ status: 401 });
    expect(calls.refreshBodies).toHaveLength(0);
    expect(onSessionExpired).not.toHaveBeenCalled(); // nothing to expire
  });

  it("never refreshes for skipAuthRefresh requests (e.g. wrong password)", async () => {
    const calls = fakeBackend();
    server.use(
      http.post("*/api/users/login", () =>
        errorResponse(401, "UNAUTHORIZED", "Invalid email or password"),
      ),
    );

    const error = await failure(
      apiClient.post(
        "/users/login",
        { email: "a@b.c", password: "wrong" },
        { skipAuthRefresh: true },
      ),
    );

    expect(error).toMatchObject({
      status: 401,
      message: "Invalid email or password",
    });
    expect(calls.refreshBodies).toHaveLength(0);
  });
});
