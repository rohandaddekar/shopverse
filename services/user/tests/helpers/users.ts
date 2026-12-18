import type { RegisterInput } from "@shopverse/shared-types";
import type { Response } from "supertest";

let counter = 0;

// A valid register body. Each call gets a unique email;
// override only what the test cares about.
export function registerInput(
  overrides: Partial<RegisterInput> = {},
): RegisterInput {
  counter += 1;

  return {
    name: `Test User ${counter}`,
    email: `user${counter}@example.com`,
    password: "correct-horse-battery",
    ...overrides,
  };
}

// The full "Set-Cookie" line for one cookie, e.g.
// "access_token=eyJ...; Max-Age=900; Path=/; HttpOnly; SameSite=Strict"
export function setCookieLine(res: Response, name: string): string | undefined {
  // supertest types headers as `any`: treat it as unknown and narrow it,
  // like any other data that comes from the network.
  const header: unknown = res.headers["set-cookie"];
  const lines = Array.isArray(header)
    ? header.filter((line): line is string => typeof line === "string")
    : typeof header === "string"
      ? [header]
      : [];
  return lines.find((line) => line.startsWith(`${name}=`));
}

// Only "name=value", the part a browser sends back in its "Cookie" header.
export function cookiePair(res: Response, name: string): string {
  const line = setCookieLine(res, name);
  if (!line) throw new Error(`Response did not set the ${name} cookie`);
  return line.split(";")[0] ?? "";
}
