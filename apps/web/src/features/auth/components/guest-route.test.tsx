import { screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { Route, Routes, useLocation } from "react-router";
import { describe, expect, it } from "vitest";

import { renderWithProviders } from "@/testing/render";
import { guestBackend, server } from "@/testing/server";

import { GuestRoute } from "./guest-route";
import { LoginForm } from "./login-form";

const asha = {
  id: "u1",
  name: "Asha",
  email: "asha@example.com",
  role: "customer",
};

// Stands in for every other page: shows the URL we ended up on.
function CurrentUrl() {
  const { pathname, search } = useLocation();
  return <p>Now at {pathname + search}</p>;
}

function renderLoginAt(url: string) {
  return renderWithProviders(
    <Routes>
      <Route element={<GuestRoute />}>
        <Route path="/login" element={<LoginForm />} />
      </Route>
      <Route path="*" element={<CurrentUrl />} />
    </Routes>,
    { url },
  );
}

describe("GuestRoute", () => {
  it("shows the login page to a guest", async () => {
    guestBackend();
    renderLoginAt("/login");

    expect(
      await screen.findByRole("button", { name: "Log in" }),
    ).toBeInTheDocument();
  });

  it("sends a logged-in user away from the login page", async () => {
    server.use(
      http.get("*/api/users/me", () => HttpResponse.json({ data: asha })),
    );
    renderLoginAt("/login");

    expect(await screen.findByText("Now at /")).toBeInTheDocument();
  });

  it.each([
    ["back to the page they came from", "/?page=3", "/?page=3"],
    ["home when ?redirect= points to another site", "//evil.com", "/"],
  ])("after login, sends the user %s", async (_name, redirect, expected) => {
    guestBackend();
    server.use(
      http.post("*/api/users/login", () => HttpResponse.json({ data: asha })),
    );
    const { user } = renderLoginAt(
      `/login?redirect=${encodeURIComponent(redirect)}`,
    );

    await user.type(await screen.findByLabelText("Email"), asha.email);
    await user.type(screen.getByLabelText("Password"), "secret-password");
    await user.click(screen.getByRole("button", { name: "Log in" }));

    expect(await screen.findByText(`Now at ${expected}`)).toBeInTheDocument();
  });
});
