import { describe, expect, it, vi } from "vitest";
import { ClosureConflictError, ClosureService, type ClosureRepository } from "./closure-service";

function repository(overrides: Record<string, unknown> = {}): ClosureRepository {
  const context = { loan: { id: "loan-1", status: "active" as const, remainingAmount: 0 }, blockingPayments: 0, closedAt: null as Date | null, ...overrides };
  return { transaction: async (work) => work({ getContextForUpdate: vi.fn().mockResolvedValue(context), transitionToClosed: vi.fn().mockResolvedValue(true), appendEvent: vi.fn(), createDiscrepancy: vi.fn().mockResolvedValue({ id: "d1" }) }) };
}
describe("loan closure", () => {
  it("closes only at zero balance without pending or disputed payments", async () => {
    await expect(new ClosureService(repository()).close("loan-1", "lender-1", new Date("2026-07-17"))).resolves.toMatchObject({ status: "closed" });
    await expect(new ClosureService(repository({ loan: { id: "loan-1", status: "active", remainingAmount: 1 } })).close("loan-1", "lender-1", new Date())).rejects.toBeInstanceOf(ClosureConflictError);
    await expect(new ClosureService(repository({ blockingPayments: 1 })).close("loan-1", "lender-1", new Date())).rejects.toBeInstanceOf(ClosureConflictError);
  });
  it("accepts discrepancy reports only within seven days after closure", async () => {
    const service = new ClosureService(repository({ loan: { id: "loan-1", status: "closed", remainingAmount: 0 }, closedAt: new Date("2026-07-10") }));
    await expect(service.reportDiscrepancy("loan-1", "borrower", "Не учтён перевод", new Date("2026-07-17"))).resolves.toMatchObject({ id: "d1" });
    await expect(service.reportDiscrepancy("loan-1", "borrower", "Поздно", new Date("2026-07-18"))).rejects.toBeInstanceOf(ClosureConflictError);
  });
});
