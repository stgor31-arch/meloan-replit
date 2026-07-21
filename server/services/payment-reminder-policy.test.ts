import { describe, expect, it } from "vitest";
import { classifyPaymentReminder } from "./payment-reminder-policy";

describe("payment reminder policy", () => {
  it("creates a due-tomorrow reminder for an active upcoming payment", () => {
    expect(classifyPaymentReminder(
      { status: "upcoming", date: "2026-07-22" },
      "active",
      "2026-07-21",
    )).toBe("due_tomorrow");
  });

  it("creates a daily reminder for an overdue payment", () => {
    expect(classifyPaymentReminder(
      { status: "overdue", date: "2026-07-15" },
      "overdue",
      "2026-07-21",
    )).toBe("overdue");
  });

  it("does not remind for paid or distant upcoming payments", () => {
    expect(classifyPaymentReminder({ status: "paid", date: "2026-07-15" }, "active", "2026-07-21")).toBeNull();
    expect(classifyPaymentReminder({ status: "upcoming", date: "2026-08-15" }, "active", "2026-07-21")).toBeNull();
  });
});
