import {
  ACCESS_TOKEN_COOKIE,
  REFRESH_TOKEN_COOKIE,
} from "@shopverse/auth-middleware";
import {
  CLIENT_HEADER,
  MOBILE_CLIENT,
  MobileAuthSessionSchema,
  type MobileAuthSession,
} from "@shopverse/shared-types";
import request from "supertest";
import { describe, expect, it } from "vitest";

import { createApp } from "@/app.js";

import { cookiePair, registerInput } from "./helpers/users.js";

// The MOBILE flow: "X-Client: mobile" → tokens in the JSON body, no cookies.
const app = createApp();
const MOBILE = { [CLIENT_HEADER]: MOBILE_CLIENT };

// Registers through the API as the mobile app and returns the parsed session
// (parsing with the shared schema = the contract the app relies on).
async function registerMobile(): Promise<MobileAuthSession> {
  const res = await request(app)
    .post("/api/users/register")
    .set(MOBILE)
    .send(registerInput());

  expect(res.status).toBe(201);
  return MobileAuthSessionSchema.parse(res.body.data);
}

describe("mobile register / login", () => {
  it("register returns user + tokens in the body and sets no cookies", async () => {
    const res = await request(app)
      .post("/api/users/register")
      .set(MOBILE)
      .send(registerInput());

    expect(res.status).toBe(201);
    const session = MobileAuthSessionSchema.parse(res.body.data);
    expect(session.user.role).toBe("customer");
    expect(session.accessToken).not.toBe("");
    expect(session.refreshToken).not.toBe("");
    expect(res.headers["set-cookie"]).toBeUndefined();
  });

  it("login returns user + tokens in the body and sets no cookies", async () => {
    const input = registerInput();
    await request(app).post("/api/users/register").send(input);

    const res = await request(app)
      .post("/api/users/login")
      .set(MOBILE)
      .send({ email: input.email, password: input.password });

    expect(res.status).toBe(200);
    expect(MobileAuthSessionSchema.parse(res.body.data).user.email).toBe(
      input.email,
    );
    expect(res.headers["set-cookie"]).toBeUndefined();
  });

  it("the access token works as a Bearer token", async () => {
    const session = await registerMobile();

    const res = await request(app)
      .get("/api/users/me")
      .set("Authorization", `Bearer ${session.accessToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual(session.user);
  });
});

describe("mobile refresh", () => {
  it("rotates the body token: new tokens, the old one stops working", async () => {
    const session = await registerMobile();

    const res = await request(app)
      .post("/api/users/refresh")
      .set(MOBILE)
      .send({ refreshToken: session.refreshToken });

    expect(res.status).toBe(200);
    const next = MobileAuthSessionSchema.parse(res.body.data);
    expect(next.user).toEqual(session.user);
    expect(next.refreshToken).not.toBe(session.refreshToken);
    expect(res.headers["set-cookie"]).toBeUndefined();

    const reused = await request(app)
      .post("/api/users/refresh")
      .set(MOBILE)
      .send({ refreshToken: session.refreshToken });
    expect(reused.status).toBe(401);
  });

  it("returns 401 without a refresh token in the body", async () => {
    const res = await request(app).post("/api/users/refresh").set(MOBILE);

    expect(res.status).toBe(401);
  });

  it("ignores the refresh cookie (XSS can't swap a cookie for readable tokens)", async () => {
    const web = await request(app)
      .post("/api/users/register")
      .send(registerInput());

    const res = await request(app)
      .post("/api/users/refresh")
      .set(MOBILE)
      .set("Cookie", cookiePair(web, REFRESH_TOKEN_COOKIE));

    expect(res.status).toBe(401);
  });

  it("the web flow ignores a refresh token in the body", async () => {
    const session = await registerMobile();

    const res = await request(app)
      .post("/api/users/refresh")
      .send({ refreshToken: session.refreshToken });

    expect(res.status).toBe(401);
  });
});

describe("mobile logout", () => {
  it("revokes the body token and touches no cookies", async () => {
    const session = await registerMobile();

    const res = await request(app)
      .post("/api/users/logout")
      .set(MOBILE)
      .send({ refreshToken: session.refreshToken });

    expect(res.status).toBe(204);
    expect(res.headers["set-cookie"]).toBeUndefined();

    const after = await request(app)
      .post("/api/users/refresh")
      .set(MOBILE)
      .send({ refreshToken: session.refreshToken });
    expect(after.status).toBe(401);
  });

  it("still sets cookies for the web on login (no header = web)", async () => {
    const input = registerInput();
    await request(app).post("/api/users/register").set(MOBILE).send(input);

    const res = await request(app)
      .post("/api/users/login")
      .send({ email: input.email, password: input.password });

    expect(cookiePair(res, ACCESS_TOKEN_COOKIE)).toMatch(/^access_token=/);
  });
});
