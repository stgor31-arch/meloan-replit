import type { LoanStatus } from "@shared/loan-status";
import { assertLoanTransition } from "../domain/loan-state";
import { LEGAL_DOCUMENT_TYPES } from "../domain/legal-seed";

export class LoanAcceptanceConflictError extends Error {
  constructor() {
    super("Loan cannot be accepted");
  }
}

interface AcceptanceRepository<TLoan extends { id: string; status: string }> {
  acceptPendingLoan(
    id: string,
    data: {
      borrowerPassport: string;
      borrowerAddress: string;
      signedAt: string;
    },
  ): Promise<TLoan | undefined>;
  getLoan(id: string): Promise<TLoan | undefined>;
}

export async function acceptLoanIdempotently<
  TLoan extends { id: string; status: string },
>(
  repository: AcceptanceRepository<TLoan>,
  loanId: string,
  data: {
    borrowerPassport: string;
    borrowerAddress: string;
    signedAt: string;
  },
  promoteAccess: () => void,
): Promise<TLoan> {
  const accepted = await repository.acceptPendingLoan(loanId, data);
  if (accepted) {
    promoteAccess();
    return accepted;
  }

  const existing = await repository.getLoan(loanId);
  if (existing?.status === "active") {
    promoteAccess();
    return existing;
  }
  throw new LoanAcceptanceConflictError();
}

type LifecycleStatus = LoanStatus;

interface AcceptanceDocument {
  id: string;
  type: string;
  version: string;
  contentHash: string;
  content: string;
  status: "draft" | "published" | "retired";
}

interface VersionedAcceptanceTransaction {
  getAcceptanceContext(invitationId: string): Promise<{
    invitation: {
      id: string;
      loanId: string;
      loanVersionId: string;
      expiresAt: Date;
      revokedAt: Date | null;
    };
    loan: { id: string; status: LifecycleStatus; currentVersionId: string };
    version: { id: string; loanId: string; version: number };
    documents: AcceptanceDocument[];
  }>;
  saveBorrowerData(loanId: string, data: {
    borrowerPassport: string;
    borrowerAddress: string;
    signedAt: string;
  }): Promise<void>;
  createConsent(data: {
    loanId: string;
    borrowerId: string;
    documentVersionId: string;
    acceptedAt: Date;
  }): Promise<void>;
  createDocumentSnapshot(data: {
    loanId: string;
    loanVersionId: string;
    documentVersionId: string;
    type: string;
    version: string;
    contentHash: string;
    content: string;
  }): Promise<void>;
  transitionLoanStatus(
    loanId: string,
    from: LifecycleStatus,
    to: LifecycleStatus,
  ): Promise<boolean>;
  revokeInvitation(id: string, reason?: string): Promise<void>;
  createDisbursement(data: {
    loanId: string;
    amount: number;
    method: string;
    reference: string;
    disbursedAt: Date;
  }): Promise<{ id: string; loanId: string; status: "pending" | "confirmed" | "cancelled" }>;
  getDisbursement(id: string): Promise<{
    id: string;
    loanId: string;
    status: "pending" | "confirmed" | "cancelled";
  }>;
  confirmDisbursement(id: string, confirmedAt: Date): Promise<{
    id: string;
    loanId: string;
    status: "pending" | "confirmed" | "cancelled";
  }>;
  getLoanForDisbursement(loanId: string): Promise<{
    status: LifecycleStatus;
    amount: number;
  }>;
}

export interface VersionedAcceptanceRepository {
  transaction<T>(work: (tx: VersionedAcceptanceTransaction) => Promise<T>): Promise<T>;
}

export async function acceptVersionedLoanTerms(
  repository: VersionedAcceptanceRepository,
  command: {
    invitationId: string;
    loanVersionId: string;
    borrowerId: string;
    borrowerPassport: string;
    borrowerAddress: string;
    acceptedDocumentVersionIds: string[];
    acceptedAt: Date;
  },
) {
  return repository.transaction(async (tx) => {
    const context = await tx.getAcceptanceContext(command.invitationId);
    if (
      context.invitation.revokedAt ||
      context.invitation.expiresAt.getTime() <= command.acceptedAt.getTime()
    ) {
      throw new LoanAcceptanceConflictError();
    }
    if (
      context.loan.currentVersionId !== command.loanVersionId ||
      context.invitation.loanVersionId !== command.loanVersionId ||
      context.version.id !== command.loanVersionId
    ) {
      throw new LoanAcceptanceConflictError();
    }
    if (![
      "invitation_sent",
      "invitation_viewed",
      "awaiting_borrower_confirmation",
    ].includes(context.loan.status)) {
      throw new LoanAcceptanceConflictError();
    }

    const acceptedIds = new Set(command.acceptedDocumentVersionIds);
    const documentTypes = new Set(context.documents.map((document) => document.type));
    if (
      context.documents.length !== LEGAL_DOCUMENT_TYPES.length ||
      documentTypes.size !== LEGAL_DOCUMENT_TYPES.length ||
      LEGAL_DOCUMENT_TYPES.some((type) => !documentTypes.has(type)) ||
      context.documents.some(
        (document) => document.status !== "published" || !acceptedIds.has(document.id),
      ) || acceptedIds.size !== context.documents.length
    ) {
      throw new LoanAcceptanceConflictError();
    }

    let status = context.loan.status;
    if (status === "invitation_sent") {
      assertLoanTransition(status, "invitation_viewed");
      if (!(await tx.transitionLoanStatus(context.loan.id, status, "invitation_viewed"))) {
        throw new LoanAcceptanceConflictError();
      }
      status = "invitation_viewed";
    }
    if (status === "invitation_viewed") {
      assertLoanTransition(status, "awaiting_borrower_confirmation");
      if (!(await tx.transitionLoanStatus(context.loan.id, status, "awaiting_borrower_confirmation"))) {
        throw new LoanAcceptanceConflictError();
      }
      status = "awaiting_borrower_confirmation";
    }

    await tx.saveBorrowerData(context.loan.id, {
      borrowerPassport: command.borrowerPassport,
      borrowerAddress: command.borrowerAddress,
      signedAt: command.acceptedAt.toISOString(),
    });
    for (const document of context.documents) {
      await tx.createConsent({
        loanId: context.loan.id,
        borrowerId: command.borrowerId,
        documentVersionId: document.id,
        acceptedAt: command.acceptedAt,
      });
      await tx.createDocumentSnapshot({
        loanId: context.loan.id,
        loanVersionId: context.version.id,
        documentVersionId: document.id,
        type: document.type,
        version: document.version,
        contentHash: document.contentHash,
        content: document.content,
      });
    }
    assertLoanTransition(status, "terms_confirmed");
    if (!(await tx.transitionLoanStatus(context.loan.id, status, "terms_confirmed"))) {
      throw new LoanAcceptanceConflictError();
    }
    await tx.revokeInvitation(context.invitation.id, "accepted");
    return { loanId: context.loan.id, status: "terms_confirmed" as const };
  });
}

export async function requestLoanTermsChange(
  repository: VersionedAcceptanceRepository,
  command: { invitationId: string; reason: string },
) {
  return repository.transaction(async (tx) => {
    const context = await tx.getAcceptanceContext(command.invitationId);
    assertLoanTransition(context.loan.status, "change_requested");
    if (!(await tx.transitionLoanStatus(context.loan.id, context.loan.status, "change_requested"))) {
      throw new LoanAcceptanceConflictError();
    }
    await tx.revokeInvitation(context.invitation.id, command.reason);
    return { loanId: context.loan.id, status: "change_requested" as const };
  });
}

export async function rejectLoanTerms(
  repository: VersionedAcceptanceRepository,
  command: { invitationId: string; reason?: string },
) {
  return repository.transaction(async (tx) => {
    const context = await tx.getAcceptanceContext(command.invitationId);
    assertLoanTransition(context.loan.status, "rejected");
    if (!(await tx.transitionLoanStatus(context.loan.id, context.loan.status, "rejected"))) {
      throw new LoanAcceptanceConflictError();
    }
    await tx.revokeInvitation(context.invitation.id, command.reason);
    return { loanId: context.loan.id, status: "rejected" as const };
  });
}

export async function createLoanDisbursement(
  repository: VersionedAcceptanceRepository,
  command: {
    loanId: string;
    amount: number;
    method: string;
    reference: string;
    disbursedAt: Date;
  },
) {
  return repository.transaction(async (tx) => {
    const loan = await tx.getLoanForDisbursement(command.loanId);
    if (loan.status !== "terms_confirmed" || loan.amount !== command.amount) {
      throw new LoanAcceptanceConflictError();
    }
    assertLoanTransition(loan.status, "awaiting_disbursement");
    if (!(await tx.transitionLoanStatus(command.loanId, loan.status, "awaiting_disbursement"))) {
      throw new LoanAcceptanceConflictError();
    }
    const disbursement = await tx.createDisbursement(command);
    assertLoanTransition("awaiting_disbursement", "awaiting_receipt_confirmation");
    if (!(await tx.transitionLoanStatus(command.loanId, "awaiting_disbursement", "awaiting_receipt_confirmation"))) {
      throw new LoanAcceptanceConflictError();
    }
    return disbursement;
  });
}

export async function confirmDisbursementReceipt(
  repository: VersionedAcceptanceRepository,
  command: { loanId: string; disbursementId: string; confirmedAt: Date },
) {
  return repository.transaction(async (tx) => {
    const { status } = await tx.getLoanForDisbursement(command.loanId);
    const disbursement = await tx.getDisbursement(command.disbursementId);
    if (
      status !== "awaiting_receipt_confirmation" ||
      disbursement.loanId !== command.loanId ||
      disbursement.status !== "pending"
    ) {
      throw new LoanAcceptanceConflictError();
    }
    const confirmed = await tx.confirmDisbursement(
      command.disbursementId,
      command.confirmedAt,
    );
    assertLoanTransition(status, "active");
    if (!(await tx.transitionLoanStatus(command.loanId, status, "active"))) {
      throw new LoanAcceptanceConflictError();
    }
    return confirmed;
  });
}
