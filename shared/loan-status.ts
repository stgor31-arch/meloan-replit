export const LOAN_STATUSES = [
  "draft",
  "pending",
  "invitation_sent",
  "invitation_viewed",
  "awaiting_borrower_confirmation",
  "terms_confirmed",
  "awaiting_disbursement",
  "awaiting_receipt_confirmation",
  "active",
  "overdue",
  "closed",
  "rejected",
  "cancelled",
  "change_requested",
] as const;

export type LoanStatus = (typeof LOAN_STATUSES)[number];
