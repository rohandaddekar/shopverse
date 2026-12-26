import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import { renderWithProviders } from "@/testing/render";
import { errorResponse, server } from "@/testing/server";

import { RegisterForm } from "./register-form";

const asha = {
  id: "u1",
  name: "Asha",
  email: "asha@example.com",
  role: "customer",
};

const field = (label: string) => screen.getByLabelText(label);

// Answers POST /users/register and remembers what the form sent.
function registerBackend(answer: () => Response) {
  const bodies: unknown[] = [];
  server.use(
    http.post("*/api/users/register", async ({ request }) => {
      bodies.push(await request.json());
      return answer();
    }),
  );
  return bodies;
}

async function fillAndSubmit({ confirm = "secret-password" } = {}) {
  const { user, queryClient } = renderWithProviders(<RegisterForm />);
  await user.type(field("Name"), "Asha");
  await user.type(field("Email"), "asha@example.com");
  await user.type(field("Password"), "secret-password");
  await user.type(field("Confirm password"), confirm);
  await user.click(screen.getByRole("button", { name: "Create account" }));
  return { user, queryClient };
}

describe("RegisterForm", () => {
  it("never sends confirmPassword, and stores the new user as `me`", async () => {
    const bodies = registerBackend(() =>
      HttpResponse.json({ data: asha }, { status: 201 }),
    );
    const { queryClient } = await fillAndSubmit();

    await waitFor(() =>
      expect(queryClient.getQueryData(["auth", "me"])).toEqual(asha),
    );
    expect(bodies).toEqual([
      { name: "Asha", email: "asha@example.com", password: "secret-password" },
    ]);
  });

  it("catches a typo in the password before sending anything", async () => {
    const bodies = registerBackend(() => HttpResponse.json({ data: asha }));
    const { user } = await fillAndSubmit({ confirm: "secret-passwor" });

    await waitFor(() =>
      expect(field("Confirm password")).toHaveAccessibleDescription(
        "Passwords don't match",
      ),
    );
    expect(bodies).toEqual([]);

    // Fixing the OTHER field (password) must clear the error too.
    await user.type(field("Password"), "{Backspace}");
    await waitFor(() =>
      expect(
        screen.queryByText("Passwords don't match"),
      ).not.toBeInTheDocument(),
    );
  });

  it("shows a taken email (409) under the email field and focuses it", async () => {
    registerBackend(() => errorResponse(409, "CONFLICT"));
    await fillAndSubmit();

    await waitFor(() =>
      expect(field("Email")).toHaveAccessibleDescription(
        "This email is already registered",
      ),
    );
    expect(field("Email")).toHaveFocus();
  });

  it("shows server errors for fields it doesn't have above the form", async () => {
    registerBackend(() =>
      errorResponse(400, "VALIDATION_ERROR", [
        { field: "name", message: "Name not allowed" },
        { field: "referralCode", message: "Unknown referral code" },
      ]),
    );
    await fillAndSubmit();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Unknown referral code",
    );
    expect(field("Name")).toHaveAccessibleDescription("Name not allowed");
  });
});
