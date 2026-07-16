import { describe, expect, it } from "vitest";
import { assertLoanTransition, canTransitionLoan } from "./loan-state";

describe("loan state machine", () => {
  it.each([
    ["draft", "invitation_sent"],
    ["invitation_sent", "invitation_viewed"],
    ["invitation_viewed", "awaiting_borrower_confirmation"],
    ["awaiting_borrower_confirmation", "terms_confirmed"],
    ["terms_confirmed", "awaiting_disbursement"],
    ["awaiting_disbursement", "awaiting_receipt_confirmation"],
    ["awaiting_receipt_confirmation", "active"],
    ["pending", "active"],
    ["active", "overdue"],
    ["overdue", "active"],
    ["active", "closed"],
  ] as const)("allows %s -> %s", (from, to) => {
    expect(canTransitionLoan(from, to)).toBe(true);
    expect(() => assertLoanTransition(from, to)).not.toThrow();
  });

  it.each([
    ["closed", "active"],
    ["cancelled", "active"],
    ["draft", "closed"],
    ["active", "terms_confirmed"],
  ] as const)("rejects %s -> %s", (from, to) => {
    expect(canTransitionLoan(from, to)).toBe(false);
    expect(() => assertLoanTransition(from, to)).toThrow(
      `Invalid loan transition: ${from} -> ${to}`,
    );
  });
});
