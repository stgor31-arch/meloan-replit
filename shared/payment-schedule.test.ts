import { describe, expect, it } from "vitest";
import { requiresPaymentStrategy } from "./payment-schedule";

describe("payment schedule rules", () => {
  it("requires a strategy for a full regular payment made before its due date", () => {
    expect(requiresPaymentStrategy({
      frequency: "monthly",
      paymentAmount: 50_000,
      scheduledAmount: 50_000,
      paidAt: "2026-08-17",
      scheduledAt: "2026-09-01",
    })).toBe(true);
  });

  it("does not require a strategy for a regular payment on its due date", () => {
    expect(requiresPaymentStrategy({
      frequency: "monthly",
      paymentAmount: 50_000,
      scheduledAmount: 50_000,
      paidAt: "2026-09-01",
      scheduledAt: "2026-09-01",
    })).toBe(false);
  });

  it("does not require a strategy for a one-time loan", () => {
    expect(requiresPaymentStrategy({
      frequency: "once",
      paymentAmount: 50_000,
      scheduledAmount: 40_000,
      paidAt: "2026-08-17",
      scheduledAt: "2026-09-01",
    })).toBe(false);
  });
});
