import type { LoanStatus } from "@shared/loan-status";
import { recalculatePayment, type OverpaymentStrategy, type RecalculationRow } from "../domain/payment-recalculation";
import { findPayableScheduleItem, requiresPaymentStrategy } from "@shared/payment-schedule";

interface PaymentContext {
  request: { id: string; loanId: string; amount: number; status: string };
  loan: { id: string; remainingAmount: number; ratePercent: string; frequency: "once" | "monthly" | "weekly" | "daily"; monthlyPayment: number; startDate: string; status: LoanStatus; currentVersionId: string | null };
  schedule: RecalculationRow[];
}
interface PaymentTransaction {
  getContextForUpdate(requestId: string): Promise<PaymentContext>;
  confirmPendingRequest(id: string, data: { confirmedAmount: number; confirmedAt: Date; strategy?: OverpaymentStrategy }): Promise<boolean>;
  replaceSchedule(loanId: string, schedule: RecalculationRow[]): Promise<void>;
  createScheduleVersion(data: { loanVersionId: string; schedule: RecalculationRow[] }): Promise<void>;
  updateLoan(id: string, data: { remainingAmount: number; monthlyPayment: number; status: LoanStatus }): Promise<void>;
  appendAuditEvent(data: { loanId: string; type: string; data: Record<string, unknown> }): Promise<void>;
}
export interface PaymentRepository {
  getContext(requestId: string): Promise<PaymentContext>;
  transaction<T>(work: (tx: PaymentTransaction) => Promise<T>): Promise<T>;
  createRequest(data: { loanId: string; amount: number; timestamp: string; reportedAt: Date; paymentMethod: string; comment?: string; evidenceUrl?: string }): Promise<unknown>;
  rejectRequest(id: string, reason: string): Promise<boolean>;
  disputeRequest(id: string, reason: string): Promise<boolean>;
}
export class PaymentConflictError extends Error {}

export class PaymentService {
  constructor(private readonly repository: PaymentRepository) {}

  async previewPaymentConfirmation(input: { requestId: string; amountMinor: number; paidAt: string; strategy?: OverpaymentStrategy }) {
    const context = await this.repository.getContext(input.requestId);
    this.validate(context, input);
    return recalculatePayment({ remainingPrincipal: context.loan.remainingAmount, annualRatePercent: Number(context.loan.ratePercent), frequency: context.loan.frequency, regularPayment: context.loan.monthlyPayment, paymentAmount: input.amountMinor, paidAt: input.paidAt, strategy: input.strategy, schedule: context.schedule, accrualStartDate: context.loan.startDate });
  }

  async confirm(input: { requestId: string; amountMinor: number; paidAt: string; strategy?: OverpaymentStrategy }) {
    return this.repository.transaction(async (tx) => {
      const context = await tx.getContextForUpdate(input.requestId);
      this.validate(context, input);
      if (!context.loan.currentVersionId) throw new PaymentConflictError("Payment cannot be confirmed");
      const preview = recalculatePayment({ remainingPrincipal: context.loan.remainingAmount, annualRatePercent: Number(context.loan.ratePercent), frequency: context.loan.frequency, regularPayment: context.loan.monthlyPayment, paymentAmount: input.amountMinor, paidAt: input.paidAt, strategy: input.strategy, schedule: context.schedule, accrualStartDate: context.loan.startDate });
      if (!(await tx.confirmPendingRequest(input.requestId, { confirmedAmount: input.amountMinor, confirmedAt: new Date(input.paidAt), strategy: input.strategy }))) throw new PaymentConflictError("Payment already handled");
      await tx.replaceSchedule(context.loan.id, preview.schedule);
      await tx.createScheduleVersion({ loanVersionId: context.loan.currentVersionId, schedule: preview.schedule });
      await tx.updateLoan(context.loan.id, { remainingAmount: preview.remainingPrincipal, monthlyPayment: preview.newRegularPayment, status: preview.status });
      await tx.appendAuditEvent({ loanId: context.loan.id, type: "payment_confirmed", data: { requestId: input.requestId, amountMinor: input.amountMinor, paidAt: input.paidAt, strategy: input.strategy ?? null, remainingPrincipal: preview.remainingPrincipal } });
      return preview;
    });
  }

  private validate(context: PaymentContext, input: { amountMinor: number; paidAt: string; strategy?: OverpaymentStrategy }) {
    if (context.request.status !== "pending" || !["active", "overdue"].includes(context.loan.status)) throw new PaymentConflictError("Payment request changed");
    const next = findPayableScheduleItem(context.schedule);
    if (next && requiresPaymentStrategy({
      frequency: context.loan.frequency,
      paymentAmount: input.amountMinor,
      scheduledAmount: next.amount,
      paidAt: input.paidAt,
      scheduledAt: next.date,
    }) && !input.strategy) throw new PaymentConflictError("Overpayment strategy required");
  }
}
