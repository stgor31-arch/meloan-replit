import type { LoanStatus } from "@shared/loan-status";

const ALLOWED_TRANSITIONS: Record<LoanStatus, readonly LoanStatus[]> = {
  draft: ["invitation_sent", "cancelled"],
  pending: ["active", "rejected", "cancelled"],
  invitation_sent: ["invitation_viewed", "cancelled"],
  invitation_viewed: [
    "awaiting_borrower_confirmation",
    "change_requested",
    "rejected",
    "cancelled",
  ],
  awaiting_borrower_confirmation: [
    "terms_confirmed",
    "change_requested",
    "rejected",
    "cancelled",
  ],
  terms_confirmed: ["awaiting_disbursement", "cancelled"],
  awaiting_disbursement: ["awaiting_receipt_confirmation", "cancelled"],
  awaiting_receipt_confirmation: ["active", "change_requested", "cancelled"],
  active: ["overdue", "closed", "cancelled"],
  overdue: ["active", "closed", "cancelled"],
  closed: [],
  rejected: [],
  cancelled: [],
  change_requested: ["draft", "invitation_sent", "rejected", "cancelled"],
};

export function canTransitionLoan(from: LoanStatus, to: LoanStatus): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}

export function assertLoanTransition(from: LoanStatus, to: LoanStatus): void {
  if (!canTransitionLoan(from, to)) {
    throw new Error(`Invalid loan transition: ${from} -> ${to}`);
  }
}
