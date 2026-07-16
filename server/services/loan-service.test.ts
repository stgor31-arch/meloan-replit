import { describe, expect, it, vi } from "vitest";
import {
  LoanService,
  type LoanDraftRepository,
  type LoanCreationRepository,
} from "./loan-service";
import type { IdempotencyRepository } from "../domain/idempotency";

const input = {
  lenderProfileId: "profile-1",
  borrowerName: "Иван Иванов",
  borrowerContact: "+79990000000",
  amount: 100_000,
  termMonths: 12,
  ratePercent: 20,
  startDate: "2026-07-16",
  frequency: "monthly" as const,
};

function createDependencies() {
  const drafts = new Map<string, any>();
  const idempotencyValues = new Map<string, unknown>();
  const draftRepository: LoanDraftRepository = {
    create: vi.fn(async (data) => {
      const draft = { id: "draft-1", ...data };
      drafts.set(draft.id, draft);
      return draft;
    }),
    findById: vi.fn(async (id) => drafts.get(id)),
    update: vi.fn(async (id, patch) => {
      const draft = { ...drafts.get(id), ...patch };
      drafts.set(id, draft);
      return draft;
    }),
    delete: vi.fn(async (id) => drafts.delete(id)),
  };
  const loanRepository: LoanCreationRepository = {
    create: vi.fn(async () => ({ id: "loan-1" })),
  };
  const idempotencyRepository: IdempotencyRepository = {
    find: vi.fn(async (scope, key) => idempotencyValues.get(`${scope}:${key}`)),
    save: vi.fn(async (scope, key, value) => {
      idempotencyValues.set(`${scope}:${key}`, value);
      return value;
    }),
  };

  return {
    draftRepository,
    loanRepository,
    idempotencyRepository,
    service: new LoanService({
      draftRepository,
      loanRepository,
      idempotencyRepository,
    }),
  };
}

describe("LoanService", () => {
  it("stores a draft without creating a loan, schedule, document, or invitation", async () => {
    const { service, loanRepository } = createDependencies();

    const draft = await service.createDraft("user-1", input);

    expect(draft).toMatchObject({ id: "draft-1", userId: "user-1", data: input });
    expect(loanRepository.create).not.toHaveBeenCalled();
    expect(draft).not.toHaveProperty("schedule");
    expect(draft).not.toHaveProperty("documents");
    expect(draft).not.toHaveProperty("invitation");
  });

  it("creates one loan for repeated commands with the same idempotency key", async () => {
    const { service, loanRepository } = createDependencies();

    const first = await service.createLoan("user-1", "key-1", input);
    const second = await service.createLoan("user-1", "key-1", input);

    expect(first.id).toBe("loan-1");
    expect(second.id).toBe("loan-1");
    expect(loanRepository.create).toHaveBeenCalledTimes(1);
  });

  it("rejects reuse of an idempotency key with different loan terms", async () => {
    const { service, loanRepository } = createDependencies();
    await service.createLoan("user-1", "key-1", input);

    await expect(
      service.createLoan("user-1", "key-1", { ...input, amount: 200_000 }),
    ).rejects.toThrow("Idempotency-Key was already used with different data");
    expect(loanRepository.create).toHaveBeenCalledTimes(1);
  });
});
