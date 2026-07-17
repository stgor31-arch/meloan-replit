import { and, eq, sql } from "drizzle-orm";
import {
  idempotencyKeys,
  loanDrafts,
  loans,
  scheduleItems,
  loanVersions,
  loanEvents,
  scheduleVersions,
  type InsertScheduleItem,
  type StoredLoanDraft,
} from "@shared/schema";
import { createHash } from "node:crypto";
import { db } from "../db";
import type { IdempotencyRepository } from "../domain/idempotency";
import { buildLoanQuote } from "../domain/loan-calculator";
import { IdempotencyConflictError } from "../services/loan-service";
import type {
  CreateLoanInput,
  LoanCreationRepository,
  LoanDraft,
  LoanDraftRepository,
} from "../services/loan-service";

function toDraft(row: StoredLoanDraft): LoanDraft {
  return {
    id: row.id,
    userId: row.userId,
    data: row.data as Partial<CreateLoanInput>,
  };
}

export const loanDraftRepository: LoanDraftRepository = {
  async create(input) {
    const [row] = await db.insert(loanDrafts).values(input).returning();
    return toDraft(row);
  },
  async findById(id) {
    const [row] = await db.select().from(loanDrafts).where(eq(loanDrafts.id, id));
    return row ? toDraft(row) : undefined;
  },
  async update(id, patch) {
    const [row] = await db
      .update(loanDrafts)
      .set({ ...patch, updatedAt: new Date() })
      .where(eq(loanDrafts.id, id))
      .returning();
    return row ? toDraft(row) : undefined;
  },
  async delete(id) {
    const rows = await db.delete(loanDrafts).where(eq(loanDrafts.id, id)).returning({ id: loanDrafts.id });
    return rows.length > 0;
  },
};

export const loanCreationRepository: LoanCreationRepository = {
  async create(input) {
    return createLoanRows(db, input);
  },
  async createIdempotent(scope, key, requestHash, input) {
    if (!key.trim()) throw new Error("Idempotency-Key is required");

    return db.transaction(async (tx) => {
      const lockKey = `${scope}:${key.trim()}`;
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${lockKey}))`);

      const [existing] = await tx
        .select()
        .from(idempotencyKeys)
        .where(and(eq(idempotencyKeys.scope, scope), eq(idempotencyKeys.key, key.trim())));
      if (existing) {
        if (existing.requestHash !== requestHash) {
          throw new IdempotencyConflictError();
        }
        return existing.response as { id: string } & Record<string, unknown>;
      }

      const loan = await createLoanRows(tx, input);
      await tx.insert(idempotencyKeys).values({
        scope,
        key: key.trim(),
        requestHash,
        response: loan,
      });
      return loan;
    });
  },
};

type DatabaseExecutor = Pick<typeof db, "insert" | "update">;

async function createLoanRows(executor: DatabaseExecutor, input: CreateLoanInput) {
  const quote = buildLoanQuote({
    principalMinor: input.amount,
    annualRatePercent: String(input.ratePercent),
    termMonths: input.termMonths,
    frequency: input.frequency,
    startDate: input.startDate,
  });

  const [loan] = await executor.insert(loans).values({
    ...input,
    ratePercent: String(input.ratePercent),
    status: "draft",
    monthlyPayment: quote.regularPaymentMinor,
    totalRepayment: quote.totalRepaymentMinor,
    remainingAmount: input.amount,
  }).returning();

  const rows: InsertScheduleItem[] = quote.schedule.map((item) => ({
    loanId: loan.id,
    itemIndex: item.index,
    date: item.date,
    amount: item.amountMinor,
    principalPart: item.principalMinor,
    interestPart: item.interestMinor,
    remainingAfter: item.remainingMinor,
    status: "upcoming",
  }));
  const schedule = await executor.insert(scheduleItems).values(rows).returning();
  const termsJson = {
    lenderProfileId: input.lenderProfileId,
    borrowerName: input.borrowerName,
    borrowerContact: input.borrowerContact,
    amount: input.amount,
    termMonths: input.termMonths,
    ratePercent: input.ratePercent,
    startDate: input.startDate,
    frequency: input.frequency,
    regularPayment: quote.regularPaymentMinor,
    totalRepayment: quote.totalRepaymentMinor,
  };
  const termsHash = createHash("sha256")
    .update(JSON.stringify(termsJson))
    .digest("hex");
  const [version] = await executor.insert(loanVersions).values({
    loanId: loan.id,
    version: 1,
    termsJson,
    termsHash,
  }).returning();
  await executor.insert(scheduleVersions).values({
    loanVersionId: version.id,
    scheduleJson: schedule,
  });
  await executor
    .update(loans)
    .set({ currentVersionId: version.id })
    .where(eq(loans.id, loan.id));
  await executor.insert(loanEvents).values({ loanId: loan.id, type: "loan_created", data: { loanVersionId: version.id, termsHash } });
  return { ...loan, currentVersionId: version.id, schedule };
}

export const idempotencyRepository: IdempotencyRepository = {
  async find<T>(scope: string, key: string) {
    const [row] = await db
      .select()
      .from(idempotencyKeys)
      .where(and(eq(idempotencyKeys.scope, scope), eq(idempotencyKeys.key, key)));
    return row?.response as T | undefined;
  },
  async save<T>(scope: string, key: string, value: T) {
    const requestHash =
      typeof value === "object" && value && "requestHash" in value
        ? String(value.requestHash)
        : "unspecified";
    await db
      .insert(idempotencyKeys)
      .values({ scope, key, requestHash, response: value as object })
      .onConflictDoNothing({
        target: [idempotencyKeys.scope, idempotencyKeys.key],
      });
    return (await this.find<T>(scope, key)) ?? value;
  },
};
