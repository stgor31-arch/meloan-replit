// @vitest-environment jsdom

import { describe, expect, it } from "vitest";
import { getSafeBackDestination } from "./safe-back-button";

describe("getSafeBackDestination", () => {
  it.each([
    ["/master/create-loan", "/master/dashboard"],
    ["/master/profile", "/master/dashboard"],
    ["/master/loan/loan-1", "/master/dashboard"],
    ["/borrower/login", "/"],
    ["/invite/token-1", "/"],
    ["/support", "/"],
  ])("maps %s to %s", (path, expected) => {
    expect(getSafeBackDestination(path)).toBe(expected);
  });
});
