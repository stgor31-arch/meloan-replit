import { describe, expect, it } from "vitest";
import { createFixedWindowRateLimiter } from "./rate-limit";

describe("fixed window rate limiter", () => {
  it("rejects requests after the configured limit", () => {
    let now = 1_000;
    const limiter = createFixedWindowRateLimiter({
      limit: 2,
      windowMs: 60_000,
      now: () => now,
    });

    expect(limiter.consume("client-1")).toBe(true);
    expect(limiter.consume("client-1")).toBe(true);
    expect(limiter.consume("client-1")).toBe(false);

    now += 60_001;
    expect(limiter.consume("client-1")).toBe(true);
  });
});
