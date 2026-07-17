import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { loanDiscrepancies, loanEvents, loans, paymentRequests, scheduleItems } from "@shared/schema";
import { db } from "../db";
import type { AppendOnlyAuditRepository } from "../domain/audit";
import type { ClosureRepository } from "../services/closure-service";
import { projectOverdue, type OverdueRepository } from "../services/overdue-service";

export const auditRepository: AppendOnlyAuditRepository = {
  async append(data) { const [row] = await db.insert(loanEvents).values(data).returning(); return row; },
  list(loanId) { return db.select().from(loanEvents).where(eq(loanEvents.loanId, loanId)).orderBy(asc(loanEvents.createdAt)); },
};

export const closureRepository: ClosureRepository = {
  transaction(work) {
    return db.transaction(async (tx) => work({
      async getContextForUpdate(loanId) {
        await tx.execute(sql`SELECT id FROM loans WHERE id = ${loanId} FOR UPDATE`);
        const [loan] = await tx.select({ id: loans.id, status: loans.status, remainingAmount: loans.remainingAmount }).from(loans).where(eq(loans.id, loanId));
        if (!loan || !["active", "overdue", "closed"].includes(loan.status)) throw new Error("Loan unavailable");
        const blockers = await tx.select({ id: paymentRequests.id }).from(paymentRequests).where(and(eq(paymentRequests.loanId, loanId), inArray(paymentRequests.status, ["pending", "disputed"])));
        const [closedEvent] = await tx.select().from(loanEvents).where(and(eq(loanEvents.loanId, loanId), eq(loanEvents.type, "loan_closed"))).orderBy(desc(loanEvents.createdAt)).limit(1);
        const eventData = closedEvent?.data as { closedAt?: string } | undefined;
        return { loan: loan as any, blockingPayments: blockers.length, closedAt: eventData?.closedAt ? new Date(eventData.closedAt) : null };
      },
      async transitionToClosed(loanId, from) { const [row] = await tx.update(loans).set({ status: "closed" }).where(and(eq(loans.id, loanId), eq(loans.status, from), eq(loans.remainingAmount, 0))).returning({ id: loans.id }); return Boolean(row); },
      async appendEvent(data) { await tx.insert(loanEvents).values(data); },
      async createDiscrepancy(data) { const [row] = await tx.insert(loanDiscrepancies).values(data).returning(); return row; },
    }));
  },
};

export const overdueRepository: OverdueRepository = {
  async listActiveLoanIds() {
    const rows = await db.select({ id: loans.id }).from(loans).where(inArray(loans.status, ["active", "overdue"]));
    return rows.map((row) => row.id);
  },
  async projectLocked(loanId, now) {
    await db.transaction(async (tx) => {
      await tx.execute(sql`SELECT id FROM loans WHERE id = ${loanId} FOR UPDATE`);
      const [loan] = await tx.select({ status: loans.status }).from(loans).where(eq(loans.id, loanId));
      if (!loan || !["active", "overdue"].includes(loan.status)) return;
      const schedule = await tx.select({ id: scheduleItems.id, date: scheduleItems.date, status: scheduleItems.status, amount: scheduleItems.amount }).from(scheduleItems).where(eq(scheduleItems.loanId, loanId)).orderBy(asc(scheduleItems.itemIndex));
      const { loanStatus: status, schedule: projected } = projectOverdue({ loanStatus: loan.status, schedule }, now);
      const overdueItemIds = projected.filter((row) => row.status === "overdue").map((row) => row.id);
      if (overdueItemIds.length) await tx.update(scheduleItems).set({ status: "overdue" }).where(and(eq(scheduleItems.loanId, loanId), inArray(scheduleItems.id, overdueItemIds), eq(scheduleItems.status, "upcoming")));
      if (status !== loan.status) {
        const [changed] = await tx.update(loans).set({ status: status as "active" | "overdue" }).where(and(eq(loans.id, loanId), eq(loans.status, loan.status))).returning({ id: loans.id });
        if (changed) await tx.insert(loanEvents).values({ loanId, type: status === "overdue" ? "loan_overdue" : "loan_overdue_cured", data: { overdueItemIds } });
      }
    });
  },
};
