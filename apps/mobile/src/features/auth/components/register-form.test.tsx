import type { MobileAuthSession } from "@shopverse/shared-types";
import { screen, waitFor } from "@testing-library/react-native";
import { http, HttpResponse } from "msw";

import { getTokens } from "@/lib/secure-storage";
import { renderWithProviders } from "@/testing/render";
import { errorResponse, server } from "@/testing/server";

import { RegisterForm } from "./register-form";

const session: MobileAuthSession = {
  user: { id: "u1", name: "Asha", email: "asha@example.com", role: "customer" },
  accessToken: "access-1",
  refreshToken: "refresh-1",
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
  const { user, queryClient } = await renderWithProviders(<RegisterForm />);
  await user.type(field("Name"), "Asha");
  await user.type(field("Email"), "asha@example.com");
  await user.type(field("Password"), "secret-password");
  await user.type(field("Confirm password"), confirm);
  await user.press(screen.getByRole("button", { name: "Create account" }));
  return { user, queryClient };
}

describe("RegisterForm", () => {
  it("never sends confirmPassword, and logs the new user in", async () => {
    const bodies = registerBackend(() =>
      HttpResponse.json({ data: session }, { status: 201 }),
    );
    const { queryClient } = await fillAndSubmit();

    await waitFor(() =>
      expect(queryClient.getQueryData(["auth", "me"])).toEqual(session.user),
    );
    expect(await getTokens()).toEqual({
      accessToken: "access-1",
      refreshToken: "refresh-1",
    });
    expect(bodies).toEqual([
      { name: "Asha", email: "asha@example.com", password: "secret-password" },
    ]);
  });

  it("catches a typo in the password before sending anything", async () => {
    const bodies = registerBackend(() => HttpResponse.json({ data: session }));
    const { user } = await fillAndSubmit({ confirm: "secret-password1" });

    expect(await screen.findByText("Passwords don't match")).toBeOnTheScreen();
    expect(bodies).toEqual([]);

    // Fixing the OTHER field (password) must clear the error too.
    await user.type(field("Password"), "1");
    await waitFor(() =>
      expect(screen.queryByText("Passwords don't match")).not.toBeOnTheScreen(),
    );
  });

  it("explains a taken email (409)", async () => {
    registerBackend(() => errorResponse(409, "CONFLICT"));
    await fillAndSubmit();

    expect(
      await screen.findByText("This email is already registered"),
    ).toBeOnTheScreen();
    expect(screen.queryByRole("alert")).not.toBeOnTheScreen();
  });

  it("doesn't lose server errors for fields it doesn't have", async () => {
    registerBackend(() =>
      errorResponse(400, "VALIDATION_ERROR", [
        { field: "name", message: "Name not allowed" },
        { field: "referralCode", message: "Unknown referral code" },
      ]),
    );
    await fillAndSubmit();

    expect(await screen.findByText("Name not allowed")).toBeOnTheScreen();
    expect(screen.getByText("Unknown referral code")).toBeOnTheScreen();
  });
});
