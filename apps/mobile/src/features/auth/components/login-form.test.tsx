import type { MobileAuthSession } from "@shopverse/shared-types";
import { screen, waitFor } from "@testing-library/react-native";
import { http, HttpResponse } from "msw";

import { getTokens } from "@/lib/secure-storage";
import { renderWithProviders } from "@/testing/render";
import { errorResponse, server } from "@/testing/server";

import { LoginForm } from "./login-form";

const session: MobileAuthSession = {
  user: { id: "u1", name: "Asha", email: "asha@example.com", role: "customer" },
  accessToken: "access-1",
  refreshToken: "refresh-1",
};

const email = () => screen.getByLabelText("Email");
const password = () => screen.getByLabelText("Password");
const submit = () => screen.getByRole("button", { name: "Log in" });

// Answers POST /users/login and remembers what the form sent.
function loginBackend(answer: () => Response | Promise<Response>) {
  const requests: { client: string | null; body: unknown }[] = [];
  server.use(
    http.post("*/api/users/login", async ({ request }) => {
      requests.push({
        client: request.headers.get("X-Client"),
        body: await request.json(),
      });
      return answer();
    }),
  );
  return requests;
}

async function logIn() {
  const { user, queryClient } = await renderWithProviders(<LoginForm />);
  await user.type(email(), "asha@example.com");
  await user.type(password(), "secret-password");
  await user.press(submit());
  return { user, queryClient };
}

describe("LoginForm", () => {
  it("shows field errors for an empty form and sends nothing", async () => {
    const requests = loginBackend(() => HttpResponse.json({ data: session }));
    const { user } = await renderWithProviders(<LoginForm />);

    await user.press(submit());

    expect(await screen.findByText("Email is required")).toBeOnTheScreen();
    expect(screen.getByText("Password is required")).toBeOnTheScreen();
    expect(requests).toEqual([]);
  });

  it("logs in with the keyboard's Go key and stores the tokens on the phone", async () => {
    const requests = loginBackend(() => HttpResponse.json({ data: session }));
    const { user, queryClient } = await renderWithProviders(<LoginForm />);

    await user.type(email(), "  Asha@Example.com ");
    // submitEditing = the "Go" key (web: Enter).
    await user.type(password(), "secret-password", { submitEditing: true });

    // Only the user goes into the cache, never the tokens.
    await waitFor(() =>
      expect(queryClient.getQueryData(["auth", "me"])).toEqual(session.user),
    );
    expect(await getTokens()).toEqual({
      accessToken: "access-1",
      refreshToken: "refresh-1",
    });
    // "mobile" = the server puts the tokens in the body, not in cookies.
    expect(requests).toEqual([
      {
        client: "mobile",
        body: { email: "asha@example.com", password: "secret-password" },
      },
    ]);
  });

  it("doesn't say WHICH one is wrong on 401, and stores no tokens", async () => {
    loginBackend(() => errorResponse(401, "UNAUTHORIZED"));
    await logIn();

    expect(
      await screen.findByText("Invalid email or password"),
    ).toBeOnTheScreen();
    expect(await getTokens()).toBeNull();
  });

  it("shows the server's validation errors", async () => {
    loginBackend(() =>
      errorResponse(400, "VALIDATION_ERROR", [
        { field: "email", message: "This email looks wrong" },
      ]),
    );
    await logIn();

    expect(await screen.findByText("This email looks wrong")).toBeOnTheScreen();
    // Under its field, not in the form-level error box.
    expect(screen.queryByRole("alert")).not.toBeOnTheScreen();
  });

  it("shows the request id on a server error, not the server's message", async () => {
    loginBackend(() => errorResponse(500, "INTERNAL_ERROR"));
    await logIn();

    expect(
      await screen.findByText(
        "Something went wrong. Please try again. (ref: test-request-id)",
      ),
    ).toBeOnTheScreen();
  });

  it("says how long to wait after too many attempts", async () => {
    loginBackend(() => {
      const res = errorResponse(429, "TOO_MANY_REQUESTS");
      res.headers.set("Retry-After", "42");
      return res;
    });
    await logIn();

    expect(
      await screen.findByText(
        "Too many attempts. Please try again in 42 seconds.",
      ),
    ).toBeOnTheScreen();
  });

  it("still explains a 429 without a Retry-After header", async () => {
    loginBackend(() => errorResponse(429, "TOO_MANY_REQUESTS"));
    await logIn();

    expect(
      await screen.findByText(
        "Too many attempts. Please try again in a minute.",
      ),
    ).toBeOnTheScreen();
  });

  it("tells the user when the server can't be reached", async () => {
    loginBackend(() => HttpResponse.error());
    await logIn();

    expect(await screen.findByText(/Can't reach the server/)).toBeOnTheScreen();
  });

  it("sends one request even if Go is pressed again while logging in", async () => {
    // The server answers only when the test says so.
    let answerNow = () => {};
    const waiting = new Promise<void>((resolve) => (answerNow = resolve));
    const requests = loginBackend(async () => {
      await waiting;
      return HttpResponse.json({ data: session });
    });
    const { user, queryClient } = await logIn();

    expect(
      await screen.findByRole("button", { name: "Logging in…" }),
    ).toBeDisabled();
    // The Go key ignores the button's `disabled`.
    await user.type(password(), "", { submitEditing: true });

    answerNow();
    await waitFor(() =>
      expect(queryClient.getQueryData(["auth", "me"])).toEqual(session.user),
    );
    expect(requests).toHaveLength(1);
  });

  it("shows and hides the password", async () => {
    const { user } = await renderWithProviders(<LoginForm />);
    expect(password()).toHaveProp("secureTextEntry", true);

    await user.press(screen.getByRole("button", { name: "Show password" }));
    expect(password()).toHaveProp("secureTextEntry", false);

    await user.press(screen.getByRole("button", { name: "Hide password" }));
    expect(password()).toHaveProp("secureTextEntry", true);
  });
});
