import { screen, waitFor } from "@testing-library/react";
import { delay, http, HttpResponse } from "msw";
import { describe, expect, it, vi } from "vitest";

import { renderWithProviders } from "@/testing/render";
import { errorResponse, server } from "@/testing/server";

import { LoginForm } from "./login-form";

const asha = {
  id: "u1",
  name: "Asha",
  email: "asha@example.com",
  role: "customer",
};

const email = () => screen.getByLabelText("Email");
const password = () => screen.getByLabelText("Password");
const submit = () => screen.getByRole("button", { name: "Log in" });

// Answers POST /users/login and remembers what the form sent.
function loginBackend(answer: () => Response) {
  const bodies: unknown[] = [];
  server.use(
    http.post("*/api/users/login", async ({ request }) => {
      bodies.push(await request.json());
      return answer();
    }),
  );
  return bodies;
}

async function logIn() {
  const { user, queryClient } = renderWithProviders(<LoginForm />);
  await user.type(email(), "asha@example.com");
  await user.type(password(), "secret-password");
  await user.click(submit());
  return { user, queryClient };
}

describe("LoginForm", () => {
  it("shows field errors for an empty form and sends nothing", async () => {
    const bodies = loginBackend(() => HttpResponse.json({ data: asha }));
    const { user } = renderWithProviders(<LoginForm />);

    await user.click(submit());

    // The message must also be linked to its input for screen readers.
    await waitFor(() =>
      expect(email()).toHaveAccessibleDescription("Email is required"),
    );
    expect(password()).toHaveAccessibleDescription("Password is required");
    expect(bodies).toEqual([]);
  });

  it("sends the cleaned-up email and stores the user as `me`", async () => {
    const bodies = loginBackend(() => HttpResponse.json({ data: asha }));
    const { user, queryClient } = renderWithProviders(<LoginForm />);

    await user.type(email(), "  Asha@Example.com ");
    await user.type(password(), "secret-password{Enter}");

    await waitFor(() =>
      expect(queryClient.getQueryData(["auth", "me"])).toEqual(asha),
    );
    expect(bodies).toEqual([
      { email: "asha@example.com", password: "secret-password" },
    ]);
  });

  it("doesn't say WHICH one is wrong on 401", async () => {
    loginBackend(() => errorResponse(401, "UNAUTHORIZED"));
    await logIn();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /^Invalid email or password$/,
    );
  });

  it("puts the server's validation errors under their fields", async () => {
    loginBackend(() =>
      errorResponse(400, "VALIDATION_ERROR", [
        { field: "email", message: "This email looks wrong" },
      ]),
    );
    await logIn();

    await waitFor(() =>
      expect(email()).toHaveAccessibleDescription("This email looks wrong"),
    );
  });

  it("shows the request id on a server error, not the server's message", async () => {
    loginBackend(() => errorResponse(500, "INTERNAL_ERROR"));
    await logIn();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Something went wrong. Please try again. (ref: test-request-id)",
    );
  });

  it("says how long to wait after too many attempts", async () => {
    loginBackend(() => {
      const res = errorResponse(429, "TOO_MANY_REQUESTS");
      res.headers.set("Retry-After", "42");
      return res;
    });
    await logIn();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /^Too many attempts\. Please try again in 42 seconds\.$/,
    );
  });

  it("still explains a 429 without a Retry-After header", async () => {
    loginBackend(() => errorResponse(429, "TOO_MANY_REQUESTS"));
    await logIn();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /^Too many attempts\. Please try again in a minute\.$/,
    );
  });

  it("tells the user when the server can't be reached", async () => {
    loginBackend(() => HttpResponse.error());
    await logIn();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Can't reach the server",
    );
  });

  it("disables the button while logging in (no double submit)", async () => {
    server.use(
      http.post("*/api/users/login", async () => {
        await delay("infinite");
      }),
    );
    await logIn();

    expect(
      await screen.findByRole("button", { name: "Logging in…" }),
    ).toBeDisabled();
  });

  it("shows and hides the password without submitting the form", async () => {
    const { user } = renderWithProviders(<LoginForm />);
    const onSubmit = vi.fn();
    email().closest("form")?.addEventListener("submit", onSubmit);
    expect(password()).toHaveAttribute("type", "password");

    await user.click(screen.getByRole("button", { name: "Show password" }));
    expect(password()).toHaveAttribute("type", "text");

    await user.click(screen.getByRole("button", { name: "Hide password" }));
    expect(password()).toHaveAttribute("type", "password");

    expect(onSubmit).not.toHaveBeenCalled();
    // Proof that the listener works: the real submit button does trigger it.
    await user.click(submit());
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
});
