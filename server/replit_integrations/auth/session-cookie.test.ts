import { describe, expect, it } from "vitest";
import { shouldUseSecureSessionCookie } from "./session-cookie";

describe("session cookie security", () => {
  it("defaults to secure cookies", () => {
    expect(shouldUseSecureSessionCookie({})).toBe(true);
  });

  it("allows an explicit false override for loopback staging", () => {
    expect(shouldUseSecureSessionCookie({ SESSION_COOKIE_SECURE: "false" })).toBe(false);
  });
});
