import { describe, expect, it, vi } from "vitest";
import {
  acceptVersionedLoanTerms,
  acceptLoanIdempotently,
  confirmDisbursementReceipt,
  createLoanDisbursement,
  LoanAcceptanceConflictError,
  requestLoanTermsChange,
  type VersionedAcceptanceRepository,
} from "./acceptance-service";
import { LEGAL_DOCUMENT_TYPES } from "../domain/legal-seed";

const acceptedLoan = { id: "loan-1", status: "active" };
const input = {
  borrowerPassport: "45 00 123456",
  borrowerAddress: "Москва",
  signedAt: "2026-07-16T12:00:00.000Z",
};

describe("acceptLoanIdempotently", () => {
  it("promotes borrower access when the atomic accept succeeds", async () => {
    const promote = vi.fn();
    const result = await acceptLoanIdempotently(
      {
        acceptPendingLoan: vi.fn().mockResolvedValue(acceptedLoan),
        getLoan: vi.fn(),
      },
      "loan-1",
      input,
      promote,
    );

    expect(result).toEqual(acceptedLoan);
    expect(promote).toHaveBeenCalledOnce();
  });

  it("also promotes access on a retry after the loan is already active", async () => {
    const promote = vi.fn();
    const result = await acceptLoanIdempotently(
      {
        acceptPendingLoan: vi.fn().mockResolvedValue(undefined),
        getLoan: vi.fn().mockResolvedValue(acceptedLoan),
      },
      "loan-1",
      input,
      promote,
    );

    expect(result).toEqual(acceptedLoan);
    expect(promote).toHaveBeenCalledOnce();
  });

  it("rejects acceptance when the loan is in another terminal state", async () => {
    await expect(
      acceptLoanIdempotently(
        {
          acceptPendingLoan: vi.fn().mockResolvedValue(undefined),
          getLoan: vi.fn().mockResolvedValue({
            id: "loan-1",
            status: "cancelled",
          }),
        },
        "loan-1",
        input,
        vi.fn(),
      ),
    ).rejects.toBeInstanceOf(LoanAcceptanceConflictError);
  });
});

function createVersionedRepository(
  initialStatus: any = "awaiting_borrower_confirmation",
  documents: Array<{ id: string; type: string; version: string; contentHash: string; content: string; status: "published" }> | undefined = undefined,
): VersionedAcceptanceRepository & {
  events: Array<{ type: string; [key: string]: unknown }>;
} {
  const events: Array<{ type: string; [key: string]: unknown }> = [];
  const context = {
    invitation: {
      id: "invitation-1",
      loanId: "loan-1",
      loanVersionId: "version-1",
      expiresAt: new Date("2026-07-17T12:00:00.000Z"),
      revokedAt: null,
    },
    loan: {
      id: "loan-1",
      status: initialStatus,
      currentVersionId: "version-1",
    },
    version: { id: "version-1", loanId: "loan-1", version: 1 },
    documents: documents ?? [
      {
        id: "document-1",
        type: "loan-terms",
        version: "1.0",
        contentHash: "hash-1",
        content: "Условия займа",
        status: "published" as const,
      },
      {
        id: "document-2",
        type: "personal-data-consent",
        version: "1.0",
        contentHash: "hash-2",
        content: "Согласие на обработку данных",
        status: "published" as const,
      },
    ],
  };
  let disbursement = {
    id: "disbursement-1",
    loanId: "loan-1",
    status: "pending" as const,
  };

  return {
    events,
    transaction: async (work) => work({
      getAcceptanceContext: vi.fn().mockResolvedValue(context),
      saveBorrowerData: vi.fn(async (_loanId, data) => {
        events.push({ type: "borrower-data", data });
      }),
      createConsent: vi.fn(async (data) => {
        events.push({ type: "consent", data });
      }),
      createDocumentSnapshot: vi.fn(async (data) => {
        events.push({ type: "snapshot", data });
      }),
      transitionLoanStatus: vi.fn(async (_loanId, from, status) => {
        if (context.loan.status !== from) return false;
        context.loan.status = status;
        events.push({ type: "status", status });
        return true;
      }),
      revokeInvitation: vi.fn(async (id) => {
        context.invitation.revokedAt = new Date();
        events.push({ type: "revoke", id });
      }),
      createDisbursement: vi.fn(async (data) => {
        disbursement = { ...disbursement, ...data };
        events.push({ type: "disbursement", data });
        return disbursement;
      }),
      getDisbursement: vi.fn(async () => disbursement),
      confirmDisbursement: vi.fn(async () => {
        disbursement = { ...disbursement, status: "confirmed" };
        events.push({ type: "receipt-confirmed" });
        return disbursement;
      }),
      getLoanForDisbursement: vi.fn(async () => ({
        status: context.loan.status,
        amount: 100_000,
      })),
    }),
  };
}

function canonicalDocuments() {
  return LEGAL_DOCUMENT_TYPES.map((type, index) => ({
    id: `document-${index + 1}`,
    type,
    version: "2026-07-17-test.1",
    contentHash: `hash-${index + 1}`,
    content: `Документ ${type}`,
    status: "published" as const,
  }));
}

function acceptanceCommand(documentIds: string[]) {
  return {
    invitationId: "invitation-1",
    loanVersionId: "version-1",
    borrowerId: "borrower-session-1",
    borrowerPassport: "45 00 123456",
    borrowerAddress: "Москва",
    acceptedDocumentVersionIds: documentIds,
    acceptedAt: new Date("2026-07-16T12:00:00.000Z"),
  };
}

describe("versioned acceptance lifecycle", () => {
  it("records document versions and consents without activating the loan", async () => {
    const documents = canonicalDocuments();
    const repository = createVersionedRepository("awaiting_borrower_confirmation", documents);

    const result = await acceptVersionedLoanTerms(repository, acceptanceCommand(documents.map((document) => document.id)));

    expect(result.status).toBe("terms_confirmed");
    expect(repository.events.filter((event) => event.type === "consent")).toHaveLength(8);
    expect(repository.events.filter((event) => event.type === "snapshot")).toHaveLength(8);
    expect(repository.events).not.toContainEqual({ type: "status", status: "active" });
  });

  it("rejects acceptance when no published legal documents exist", async () => {
    const repository = createVersionedRepository("awaiting_borrower_confirmation", []);

    await expect(acceptVersionedLoanTerms(repository, {
      invitationId: "invitation-1",
      loanVersionId: "version-1",
      borrowerId: "borrower-session-1",
      borrowerPassport: "45 00 123456",
      borrowerAddress: "Москва",
      acceptedDocumentVersionIds: [],
      acceptedAt: new Date("2026-07-16T12:00:00.000Z"),
    })).rejects.toBeInstanceOf(LoanAcceptanceConflictError);
  });

  it("rejects a partial published legal document set", async () => {
    const documents = canonicalDocuments().slice(0, 7);
    const repository = createVersionedRepository("awaiting_borrower_confirmation", documents);

    await expect(acceptVersionedLoanTerms(repository, acceptanceCommand(documents.map((document) => document.id))))
      .rejects.toBeInstanceOf(LoanAcceptanceConflictError);
  });

  it("rejects a set missing one canonical type", async () => {
    const documents = canonicalDocuments();
    documents[7] = { ...documents[7], type: "unexpected-legal-document" };
    const repository = createVersionedRepository("awaiting_borrower_confirmation", documents);

    await expect(acceptVersionedLoanTerms(repository, acceptanceCommand(documents.map((document) => document.id))))
      .rejects.toBeInstanceOf(LoanAcceptanceConflictError);
  });

  it("rejects duplicate canonical document types", async () => {
    const documents = canonicalDocuments();
    documents[7] = { ...documents[7], type: documents[0].type };
    const repository = createVersionedRepository("awaiting_borrower_confirmation", documents);

    await expect(acceptVersionedLoanTerms(repository, acceptanceCommand(documents.map((document) => document.id))))
      .rejects.toBeInstanceOf(LoanAcceptanceConflictError);
  });

  it("invalidates the old invitation when the borrower requests changes", async () => {
    const repository = createVersionedRepository();

    await requestLoanTermsChange(repository, {
      invitationId: "invitation-1",
      reason: "Нужно изменить срок",
    });

    expect(repository.events).toContainEqual({ type: "revoke", id: "invitation-1" });
    expect(repository.events).toContainEqual({ type: "status", status: "change_requested" });
  });

  it("activates the loan only after the borrower confirms receipt", async () => {
    const repository = createVersionedRepository("terms_confirmed");

    const disbursement = await createLoanDisbursement(repository, {
      loanId: "loan-1",
      amount: 100_000,
      method: "sbp",
      reference: "Перевод 123",
      disbursedAt: new Date("2026-07-16T13:00:00.000Z"),
    });
    expect(disbursement.status).toBe("pending");
    expect(repository.events).not.toContainEqual({ type: "status", status: "active" });

    await confirmDisbursementReceipt(repository, {
      loanId: "loan-1",
      disbursementId: "disbursement-1",
      confirmedAt: new Date("2026-07-16T13:05:00.000Z"),
    });
    expect(repository.events).toContainEqual({ type: "status", status: "active" });
  });

  it("rejects a disbursement whose amount differs from the accepted principal", async () => {
    const repository = createVersionedRepository("terms_confirmed");

    await expect(createLoanDisbursement(repository, {
      loanId: "loan-1",
      amount: 1,
      method: "sbp",
      reference: "",
      disbursedAt: new Date("2026-07-16T13:00:00.000Z"),
    })).rejects.toBeInstanceOf(LoanAcceptanceConflictError);
  });

  it("rejects an invitation bound to a different loan version", async () => {
    const repository = createVersionedRepository();

    await expect(acceptVersionedLoanTerms(repository, {
      invitationId: "invitation-1",
      loanVersionId: "version-2",
      borrowerId: "borrower-session-1",
      borrowerPassport: "45 00 123456",
      borrowerAddress: "Москва",
      acceptedDocumentVersionIds: ["document-1", "document-2"],
      acceptedAt: new Date("2026-07-16T12:00:00.000Z"),
    })).rejects.toBeInstanceOf(LoanAcceptanceConflictError);
  });
});
