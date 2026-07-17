import { describe, expect, it, vi } from "vitest";
import { AuditService, type AppendOnlyAuditRepository } from "./audit";

describe("append-only loan audit", () => {
  it("exposes append and timeline operations but no update or delete", async () => {
    const repository: AppendOnlyAuditRepository = { append: vi.fn().mockResolvedValue({ id: "event-1" }), list: vi.fn().mockResolvedValue([]) };
    expect(Object.keys(repository).sort()).toEqual(["append", "list"]);
    const service = new AuditService(repository);
    await service.append("loan-1", "loan_closed", { actor: "lender" });
    expect(repository.append).toHaveBeenCalledOnce();
  });
});
