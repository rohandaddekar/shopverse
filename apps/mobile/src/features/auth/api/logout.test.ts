import { http, HttpResponse } from "msw";

import { getTokens, saveTokens } from "@/lib/secure-storage";
import { server } from "@/testing/server";

import { logout } from "./logout";

describe("logout", () => {
  beforeEach(() =>
    saveTokens({ accessToken: "access-1", refreshToken: "refresh-1" }),
  );

  it("revokes the refresh token on the server and clears the phone", async () => {
    const bodies: unknown[] = [];
    server.use(
      http.post("*/api/users/logout", async ({ request }) => {
        bodies.push(await request.json());
        return new HttpResponse(null, { status: 204 });
      }),
    );

    await logout();

    expect(bodies).toEqual([{ refreshToken: "refresh-1" }]);
    expect(await getTokens()).toBeNull();
  });

  it("clears the phone even when the server can't be reached", async () => {
    server.use(http.post("*/api/users/logout", () => HttpResponse.error()));

    await expect(logout()).rejects.toMatchObject({ code: "NETWORK_ERROR" });

    expect(await getTokens()).toBeNull();
  });
});
