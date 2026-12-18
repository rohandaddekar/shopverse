import {
  ACCESS_TOKEN_COOKIE,
  REFRESH_TOKEN_COOKIE,
} from "@shopverse/auth-middleware";
import request from "supertest";
import { describe, expect, it } from "vitest";

import { createApp } from "@/app.js";

import { cookiePair, registerInput, setCookieLine } from "./helpers/users.js";

// The WEB flow: tokens travel only in httpOnly cookies, never in the body.
// These tests pin today's behaviour, so the mobile mode (M7b) can't break it.
const app = createApp();

describe("POST /api/users/register", () => {
  it("creates a customer and sets both auth cookies", async () => {
    const res = await request(app)
      .post("/api/users/register")
      .send(registerInput({ email: "  Rohan@Example.com " }));

    expect(res.status).toBe(201);
    // Exactly the public user: no tokens, no passwordHash in the body.
    expect(res.body).toEqual({
      data: {
        id: expect.stringMatching(/^[a-f0-9]{24}$/),
        name: expect.any(String),
        email: "rohan@example.com", // trimmed + lowercased by the schema
        role: "customer",
      },
    });

    const access = setCookieLine(res, ACCESS_TOKEN_COOKIE);
    expect(access).toContain("HttpOnly");
    expect(access).toContain("SameSite=Strict");
    expect(access).toContain("Path=/;");

    const refresh = setCookieLine(res, REFRESH_TOKEN_COOKIE);
    expect(refresh).toContain("HttpOnly");
    expect(refresh).toContain("Path=/api/users");
  });

  it("ignores a role in the request (nobody registers as admin)", async () => {
    const res = await request(app)
      .post("/api/users/register")
      .send({ ...registerInput(), role: "admin" });

    expect(res.status).toBe(201);
    expect(res.body.data.role).toBe("customer");
  });

  it("returns 409 for an email that is already registered", async () => {
    const input = registerInput();
    await request(app).post("/api/users/register").send(input);

    const res = await request(app).post("/api/users/register").send(input);

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("CONFLICT");
  });

  it("returns 400 with field errors for invalid input", async () => {
    const res = await request(app)
      .post("/api/users/register")
      .send(registerInput({ password: "short" }));

    expect(res.status).toBe(400);
    expect(res.body.error.details).toEqual([
      { field: "password", message: "Password must be at least 8 characters" },
    ]);
  });
});

describe("POST /api/users/login", () => {
  it("logs in and sets both auth cookies", async () => {
    const input = registerInput();
    await request(app).post("/api/users/register").send(input);

    const res = await request(app)
      .post("/api/users/login")
      .send({ email: input.email, password: input.password });

    expect(res.status).toBe(200);
    expect(res.body.data.email).toBe(input.email);
    expect(setCookieLine(res, ACCESS_TOKEN_COOKIE)).toBeDefined();
    expect(setCookieLine(res, REFRESH_TOKEN_COOKIE)).toBeDefined();
  });

  it("gives the same 401 for a wrong password and an unknown email", async () => {
    const input = registerInput();
    await request(app).post("/api/users/register").send(input);

    const wrongPassword = await request(app)
      .post("/api/users/login")
      .send({ email: input.email, password: "wrong-password" });
    const unknownEmail = await request(app)
      .post("/api/users/login")
      .send({ email: "nobody@example.com", password: input.password });

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    // Same message → attackers can't tell which emails are registered.
    expect(wrongPassword.body.error.message).toBe(
      unknownEmail.body.error.message,
    );
  });
});

describe("GET /api/users/me", () => {
  it("returns 401 without a token", async () => {
    const res = await request(app).get("/api/users/me");

    expect(res.status).toBe(401);
  });

  it("returns the current user with the access cookie", async () => {
    const register = await request(app)
      .post("/api/users/register")
      .send(registerInput());

    const res = await request(app)
      .get("/api/users/me")
      .set("Cookie", cookiePair(register, ACCESS_TOKEN_COOKIE));

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual(register.body.data);
  });
});

describe("POST /api/users/refresh", () => {
  it("rotates the refresh token: new cookies, the old token stops working", async () => {
    const register = await request(app)
      .post("/api/users/register")
      .send(registerInput());
    const oldRefresh = cookiePair(register, REFRESH_TOKEN_COOKIE);

    const res = await request(app)
      .post("/api/users/refresh")
      .set("Cookie", oldRefresh);

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual(register.body.data);
    const newRefresh = cookiePair(res, REFRESH_TOKEN_COOKIE);
    expect(newRefresh).not.toBe(oldRefresh);

    // Single use: the same old token again → 401.
    const reused = await request(app)
      .post("/api/users/refresh")
      .set("Cookie", oldRefresh);
    expect(reused.status).toBe(401);
  });

  it("returns 401 without a refresh cookie", async () => {
    const res = await request(app).post("/api/users/refresh");

    expect(res.status).toBe(401);
  });
});

describe("POST /api/users/logout", () => {
  it("clears the cookies and revokes the refresh token", async () => {
    const register = await request(app)
      .post("/api/users/register")
      .send(registerInput());
    const refresh = cookiePair(register, REFRESH_TOKEN_COOKIE);

    const res = await request(app)
      .post("/api/users/logout")
      .set("Cookie", refresh);

    expect(res.status).toBe(204);
    // Clearing a cookie = setting it again with an expiry in the past.
    expect(setCookieLine(res, ACCESS_TOKEN_COOKIE)).toContain(
      "Expires=Thu, 01 Jan 1970",
    );
    expect(setCookieLine(res, REFRESH_TOKEN_COOKIE)).toContain(
      "Expires=Thu, 01 Jan 1970",
    );

    // The revoked token can't start a new session.
    const after = await request(app)
      .post("/api/users/refresh")
      .set("Cookie", refresh);
    expect(after.status).toBe(401);
  });
});
