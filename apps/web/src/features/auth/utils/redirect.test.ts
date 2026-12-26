import { describe, expect, it } from "vitest";

import { getSafeRedirect } from "./redirect";

describe("getSafeRedirect", () => {
  it.each(["/", "/products/abc", "/?page=2", "/products/abc?tab=info#reviews"])(
    "keeps a path on our own site: %s",
    (path) => {
      expect(getSafeRedirect(path)).toBe(path);
    },
  );

  it.each([
    ["nothing", null],
    ["an empty value", ""],
    ["another site", "https://evil.com"],
    ["another site without protocol", "//evil.com"],
    ["another site with a path", "//evil.com/products"],
    ["a dot trick (its clean path is //evil.com)", "/.//evil.com"],
    ["a parent folder trick", "/x/..//evil.com"],
    ["a backslash trick", "/\\evil.com"],
    ["a tab trick (browsers drop the tab)", "/\t/evil.com"],
    ["a script", "javascript:alert(1)"],
    ["a path without a leading slash", "products"],
  ])("sends %s to the home page", (_name, value) => {
    expect(getSafeRedirect(value)).toBe("/");
  });
});
