import { describe, expect, it } from "vitest";
import { recalculatePayment } from "./payment-recalculation";

const base = {
  remainingPrincipal: 80_000,
  annualRatePercent: 12,
  frequency: "monthly" as const,
  regularPayment: 9_000,
  paymentAmount: 30_000,
  paidAt: "2026-07-17",
  schedule: [
    { id: "paid", date: "2026-06-17", amount: 9_000, principalPart: 8_000, interestPart: 1_000, remainingAfter: 80_000, status: "paid" as const },
    { id: "next", date: "2026-07-17", amount: 9_000, principalPart: 8_200, interestPart: 800, remainingAfter: 71_800, status: "upcoming" as const },
    ...Array.from({ length: 8 }, (_, index) => ({ id: `future-${index}`, date: `2026-${String(index + 8).padStart(2, "0")}-17`, amount: 9_000, principalPart: 8_300, interestPart: 700, remainingAfter: Math.max(0, 63_500 - index * 8_300), status: "upcoming" as const })),
  ],
};

describe("payment recalculation", () => {
  it("keeps regular payment and reduces term", () => {
    const result = recalculatePayment({ ...base, strategy: "reduce_term" });
    expect(result.newRegularPayment).toBe(base.regularPayment);
    expect(result.newTerm).toBeLessThan(result.oldTerm);
  });

  it("keeps term and reduces regular payment", () => {
    const result = recalculatePayment({ ...base, strategy: "reduce_payment" });
    expect(result.newTerm).toBe(result.oldTerm);
    expect(result.newRegularPayment).toBeLessThan(base.regularPayment);
  });

  it("preserves all paid rows and never produces negative principal", () => {
    const result = recalculatePayment({ ...base, paymentAmount: 80_800, strategy: "reduce_term" });
    expect(result.schedule[0]).toEqual(base.schedule[0]);
    expect(result.schedule.every((row) => row.principalPart >= 0 && row.remainingAfter >= 0)).toBe(true);
    expect(result.remainingPrincipal).toBe(0);
    expect(result.status).toBe("closed");
    expect(result.schedule.at(-1)!.principalPart + result.schedule.at(-1)!.interestPart).toBe(result.schedule.at(-1)!.amount);
  });

  it("rejects any third strategy", () => {
    expect(() => recalculatePayment({ ...base, strategy: "write_off" as any })).toThrow(/strategy/i);
  });

  it("keeps the remaining period when the confirmed amount is partial", () => {
    const result = recalculatePayment({ ...base, paymentAmount: 4_000 });
    expect(result.newTerm).toBe(base.schedule.filter((row) => row.status === "upcoming").length);
    expect(result.remainingPrincipal).toBeGreaterThan(0);
    expect(result.schedule.at(-result.newTerm)!.date).toBe("2026-07-17");
    const paidEvent = result.schedule.find((row) => row.paidAmount === 4_000)!;
    const residual = result.schedule.find((row) => row.status === "upcoming" && row.date === "2026-07-17")!;
    expect(paidEvent.interestPart + residual.interestPart).toBe(base.schedule[1].interestPart);
    expect(paidEvent.amount + residual.amount).toBe(base.schedule[1].amount);
  });

  it("rejects an amount above the payoff amount instead of losing excess cash", () => {
    expect(() => recalculatePayment({ ...base, paymentAmount: 200_000, strategy: "reduce_term" })).toThrow(/payoff/i);
  });

  it("prorates interest for an early payment", () => {
    const result = recalculatePayment({ ...base, paidAt: "2026-07-02", paymentAmount: 30_000, strategy: "reduce_term" });
    expect(result.interestCharged).toBeLessThan(base.schedule[1].interestPart);
  });

  it("accrues sequential partial payments from the previous actual payment date", () => {
    const first = recalculatePayment({ ...base, paidAt: "2026-07-02", paymentAmount: 4_000 });
    const second = recalculatePayment({ ...base, schedule: first.schedule, remainingPrincipal: first.remainingPrincipal, paidAt: "2026-07-10", paymentAmount: 1_000 });
    expect(second.interestCharged).toBeGreaterThan(0);
    expect(second.interestCharged).toBeLessThan(first.schedule.find((row) => row.status === "upcoming")!.interestPart);
  });
});
