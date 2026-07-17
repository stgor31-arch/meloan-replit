import { differenceInCalendarDays } from "date-fns";
import { assertLoanTransition } from "../domain/loan-state";

type ClosableStatus = "active" | "overdue" | "closed";
interface ClosureTransaction {
  getContextForUpdate(loanId: string): Promise<{ loan: { id: string; status: ClosableStatus; remainingAmount: number }; blockingPayments: number; closedAt: Date | null }>;
  transitionToClosed(loanId: string, from: "active" | "overdue"): Promise<boolean>;
  appendEvent(data: { loanId: string; type: string; data: Record<string, unknown> }): Promise<void>;
  createDiscrepancy(data: { loanId: string; reporterType: string; reason: string; reportedAt: Date }): Promise<unknown>;
}
export interface ClosureRepository { transaction<T>(work: (tx: ClosureTransaction) => Promise<T>): Promise<T> }
export class ClosureConflictError extends Error {}
export class ClosureService {
  constructor(private readonly repository: ClosureRepository) {}
  close(loanId: string, actorId: string, closedAt: Date) {
    return this.repository.transaction(async (tx) => {
      const context = await tx.getContextForUpdate(loanId);
      if (context.loan.remainingAmount !== 0 || context.blockingPayments > 0 || !["active", "overdue"].includes(context.loan.status)) throw new ClosureConflictError("Loan cannot be closed");
      const from = context.loan.status as "active" | "overdue";
      assertLoanTransition(from, "closed");
      if (!(await tx.transitionToClosed(loanId, from))) throw new ClosureConflictError("Loan changed");
      await tx.appendEvent({ loanId, type: "loan_closed", data: { actorId, closedAt: closedAt.toISOString() } });
      return { loanId, status: "closed" as const, closedAt };
    });
  }
  reportDiscrepancy(loanId: string, reporterType: string, reason: string, reportedAt: Date) {
    return this.repository.transaction(async (tx) => {
      const context = await tx.getContextForUpdate(loanId);
      if (context.loan.status !== "closed" || !context.closedAt || differenceInCalendarDays(reportedAt, context.closedAt) > 7 || reportedAt < context.closedAt) throw new ClosureConflictError("Discrepancy window closed");
      const row = await tx.createDiscrepancy({ loanId, reporterType, reason, reportedAt });
      await tx.appendEvent({ loanId, type: "discrepancy_reported", data: { reporterType, reason, reportedAt: reportedAt.toISOString() } });
      return row;
    });
  }
}
