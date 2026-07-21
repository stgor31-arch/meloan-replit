import { describe, expect, it, vi } from "vitest";
import { PaymentConflictError, PaymentService, type PaymentRepository } from "./payment-service";

function repository(): PaymentRepository & { versions: unknown[]; events: unknown[]; updates: unknown[]; requestStatus: string } {
  const repo: any = {
    versions: [], events: [], updates: [], requestStatus: "pending",
    getContext: vi.fn().mockResolvedValue({
      request: { id: "request-1", loanId: "loan-1", amount: 30_000, status: "pending" },
      loan: { id: "loan-1", remainingAmount: 80_000, ratePercent: "12", frequency: "monthly", monthlyPayment: 9_000, startDate: "2026-06-17", status: "active", currentVersionId: "version-1" },
      schedule: [
        { id: "next", date: "2026-07-17", amount: 9_000, principalPart: 8_200, interestPart: 800, remainingAfter: 71_800, status: "upcoming" },
        { id: "future", date: "2026-08-17", amount: 9_000, principalPart: 8_300, interestPart: 700, remainingAfter: 63_500, status: "upcoming" },
      ],
    }),
    transaction: async (work: any) => work({
      getContextForUpdate: repo.getContext,
      confirmPendingRequest: vi.fn(async () => { if (repo.requestStatus !== "pending") return false; repo.requestStatus = "confirmed"; return true; }),
      replaceSchedule: vi.fn(), updateLoan: vi.fn(async (_id, data) => { repo.updates.push(data); }), appendAuditEvent: vi.fn(async (data) => { repo.events.push(data); }),
      createScheduleVersion: vi.fn(async (data) => { repo.versions.push(data); }),
    }),
    createRequest: vi.fn(), rejectRequest: vi.fn(), disputeRequest: vi.fn(),
  };
  return repo;
}

describe("payment service", () => {
  it("previews without mutating the repository", async () => {
    const repo = repository();
    const service = new PaymentService(repo);
    const preview = await service.previewPaymentConfirmation({ requestId: "request-1", amountMinor: 30_000, paidAt: "2026-07-17", strategy: "reduce_term" });
    expect(preview.newTerm).toBeLessThanOrEqual(preview.oldTerm);
    expect(repo.versions).toHaveLength(0);
    expect(repo.requestStatus).toBe("pending");
  });

  it("creates a new schedule version during atomic confirmation", async () => {
    const repo = repository();
    const service = new PaymentService(repo);
    await service.confirm({ requestId: "request-1", amountMinor: 30_000, paidAt: "2026-07-17", strategy: "reduce_payment" });
    expect(repo.versions).toHaveLength(1);
    expect(repo.events).toContainEqual(expect.objectContaining({ type: "payment_confirmed" }));
    await expect(service.confirm({ requestId: "request-1", amountMinor: 30_000, paidAt: "2026-07-17", strategy: "reduce_payment" })).rejects.toBeInstanceOf(PaymentConflictError);
  });

  it("requires an explicit strategy for an increased payment", async () => {
    const service = new PaymentService(repository());
    await expect(service.previewPaymentConfirmation({ requestId: "request-1", amountMinor: 30_000, paidAt: "2026-07-17" })).rejects.toBeInstanceOf(PaymentConflictError);
  });

  it("allows the lender to confirm a different factual amount", async () => {
    const service = new PaymentService(repository());
    const preview = await service.previewPaymentConfirmation({ requestId: "request-1", amountMinor: 4_000, paidAt: "2026-07-17" });
    expect(preview.principalPaid).toBeGreaterThan(0);
  });

  it("confirms a regular overdue payment without requiring an early-payment strategy", async () => {
    const repo = repository();
    (repo.getContext as any).mockResolvedValue({
      request: { id: "request-1", loanId: "loan-1", amount: 9_000, status: "pending" },
      loan: { id: "loan-1", remainingAmount: 80_000, ratePercent: "12", frequency: "monthly", monthlyPayment: 9_000, startDate: "2026-06-17", status: "overdue", currentVersionId: "version-1" },
      schedule: [
        { id: "late", date: "2026-07-17", amount: 9_000, principalPart: 8_200, interestPart: 800, remainingAfter: 71_800, status: "overdue" },
        { id: "future", date: "2026-08-17", amount: 9_000, principalPart: 8_300, interestPart: 700, remainingAfter: 63_500, status: "upcoming" },
      ],
    });

    await expect(new PaymentService(repo).confirm({
      requestId: "request-1",
      amountMinor: 9_000,
      paidAt: "2026-07-21",
    })).resolves.toBeDefined();
    expect(repo.updates).toContainEqual(expect.objectContaining({ status: "active" }));
  });
});
