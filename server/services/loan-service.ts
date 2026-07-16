import {
  executeIdempotent,
  type IdempotencyRepository,
} from "../domain/idempotency";
import { createHash } from "node:crypto";

export type PaymentFrequency = "once" | "monthly" | "weekly" | "daily";

export interface CreateLoanInput {
  lenderProfileId: string;
  borrowerName: string;
  borrowerContact: string;
  amount: number;
  termMonths: number;
  ratePercent: number;
  startDate: string;
  frequency: PaymentFrequency;
}

export interface LoanDraft {
  id: string;
  userId: string;
  data: Partial<CreateLoanInput>;
}

export interface LoanDraftRepository {
  create(input: { userId: string; data: Partial<CreateLoanInput> }): Promise<LoanDraft>;
  findById(id: string): Promise<LoanDraft | undefined>;
  update(id: string, patch: { data: Partial<CreateLoanInput> }): Promise<LoanDraft | undefined>;
  delete(id: string): Promise<boolean>;
}

export interface LoanCreationRepository {
  create(input: CreateLoanInput): Promise<{ id: string } & Record<string, unknown>>;
  createIdempotent?(
    scope: string,
    key: string,
    requestHash: string,
    input: CreateLoanInput,
  ): Promise<{ id: string } & Record<string, unknown>>;
}

export class IdempotencyConflictError extends Error {
  constructor() {
    super("Idempotency-Key was already used with different data");
  }
}

function hashLoanInput(input: CreateLoanInput): string {
  return createHash("sha256").update(JSON.stringify(input)).digest("hex");
}

export class LoanService {
  constructor(
    private readonly dependencies: {
      draftRepository: LoanDraftRepository;
      loanRepository: LoanCreationRepository;
      idempotencyRepository: IdempotencyRepository;
    },
  ) {}

  createDraft(userId: string, data: Partial<CreateLoanInput>): Promise<LoanDraft> {
    return this.dependencies.draftRepository.create({ userId, data });
  }

  async getDraft(userId: string, id: string): Promise<LoanDraft | undefined> {
    const draft = await this.dependencies.draftRepository.findById(id);
    return draft?.userId === userId ? draft : undefined;
  }

  async updateDraft(
    userId: string,
    id: string,
    data: Partial<CreateLoanInput>,
  ): Promise<LoanDraft | undefined> {
    const draft = await this.getDraft(userId, id);
    if (!draft) return undefined;
    return this.dependencies.draftRepository.update(id, {
      data: { ...draft.data, ...data },
    });
  }

  async deleteDraft(userId: string, id: string): Promise<boolean> {
    const draft = await this.getDraft(userId, id);
    if (!draft) return false;
    return this.dependencies.draftRepository.delete(id);
  }

  createLoan(userId: string, key: string, data: CreateLoanInput) {
    const scope = `create-loan:${userId}`;
    const requestHash = hashLoanInput(data);
    if (this.dependencies.loanRepository.createIdempotent) {
      return this.dependencies.loanRepository.createIdempotent(
        scope,
        key,
        requestHash,
        data,
      );
    }

    return executeIdempotent(
      this.dependencies.idempotencyRepository,
      scope,
      key,
      async () => ({
        requestHash,
        result: await this.dependencies.loanRepository.create(data),
      }),
    ).then((record) => {
      if (record.requestHash !== requestHash) {
        throw new IdempotencyConflictError();
      }
      return record.result;
    });
  }
}
