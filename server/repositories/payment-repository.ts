import { and, asc, eq, sql } from "drizzle-orm";
import { loanEvents, loans, paymentRequests, scheduleItems, scheduleVersions } from "@shared/schema";
import { db } from "../db";
import type { PaymentRepository } from "../services/payment-service";

async function context(executor: any, requestId: string) {
  const [request] = await executor.select().from(paymentRequests).where(eq(paymentRequests.id, requestId));
  if (!request) throw new Error("Payment request unavailable");
  const [loan] = await executor.select().from(loans).where(eq(loans.id, request.loanId));
  if (!loan) throw new Error("Loan unavailable");
  const schedule = await executor.select().from(scheduleItems).where(eq(scheduleItems.loanId, loan.id)).orderBy(asc(scheduleItems.itemIndex));
  return { request, loan, schedule } as any;
}

export const paymentRepository: PaymentRepository = {
  getContext: (requestId) => context(db, requestId),
  transaction(work) {
    return db.transaction(async (tx) => work({
      async getContextForUpdate(requestId) {
        await tx.execute(sql`SELECT id FROM payment_requests WHERE id = ${requestId} FOR UPDATE`);
        const [request] = await tx.select({ loanId: paymentRequests.loanId }).from(paymentRequests).where(eq(paymentRequests.id, requestId));
        if (!request) throw new Error("Payment request unavailable");
        await tx.execute(sql`SELECT id FROM loans WHERE id = ${request.loanId} FOR UPDATE`);
        return context(tx, requestId);
      },
      async confirmPendingRequest(id, data) {
        const [row] = await tx.update(paymentRequests).set({ status: "confirmed", ...data }).where(and(eq(paymentRequests.id, id), eq(paymentRequests.status, "pending"))).returning({ id: paymentRequests.id });
        return Boolean(row);
      },
      async replaceSchedule(loanId, schedule) {
        await tx.delete(scheduleItems).where(eq(scheduleItems.loanId, loanId));
        if (schedule.length) await tx.insert(scheduleItems).values(schedule.map((row, itemIndex) => ({ id: row.id, loanId, itemIndex, date: row.date, amount: row.amount, principalPart: row.principalPart, interestPart: row.interestPart, remainingAfter: row.remainingAfter, status: row.status, paidDate: row.paidDate ?? null, paidAmount: row.paidAmount ?? null })));
      },
      async createScheduleVersion(data) {
        await tx.insert(scheduleVersions).values({ loanVersionId: data.loanVersionId, scheduleJson: data.schedule });
      },
      async updateLoan(id, data) { await tx.update(loans).set(data).where(eq(loans.id, id)); },
      async appendAuditEvent(data) { await tx.insert(loanEvents).values(data); },
    }));
  },
  async createRequest(data) { const [row] = await db.insert(paymentRequests).values(data).returning(); return row; },
  async rejectRequest(id, reason) { const [row] = await db.update(paymentRequests).set({ status: "rejected", rejectionReason: reason }).where(and(eq(paymentRequests.id, id), eq(paymentRequests.status, "pending"))).returning({ id: paymentRequests.id }); return Boolean(row); },
  async disputeRequest(id, reason) { const [row] = await db.update(paymentRequests).set({ status: "disputed", disputeReason: reason }).where(and(eq(paymentRequests.id, id), eq(paymentRequests.status, "pending"))).returning({ id: paymentRequests.id }); return Boolean(row); },
};
