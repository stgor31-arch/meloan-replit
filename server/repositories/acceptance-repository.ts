import { and, eq } from "drizzle-orm";
import {
  consentRecords,
  documentVersions,
  loanDisbursements,
  loanDocumentSnapshots,
  loanInvitations,
  loanEvents,
  loans,
  loanVersions,
} from "@shared/schema";
import { db } from "../db";
import type { VersionedAcceptanceRepository } from "../services/acceptance-service";

export const acceptanceRepository: VersionedAcceptanceRepository = {
  transaction(work) {
    return db.transaction(async (tx) =>
      work({
        async getAcceptanceContext(invitationId) {
          const [invitation] = await tx
            .select()
            .from(loanInvitations)
            .where(eq(loanInvitations.id, invitationId));
          if (!invitation) throw new Error("Invitation unavailable");
          const [loan] = await tx
            .select()
            .from(loans)
            .where(eq(loans.id, invitation.loanId));
          if (!loan?.currentVersionId) throw new Error("Loan version unavailable");
          const [version] = await tx
            .select()
            .from(loanVersions)
            .where(eq(loanVersions.id, loan.currentVersionId));
          if (!version) throw new Error("Loan version unavailable");
          const documents = await tx
            .select()
            .from(documentVersions)
            .where(eq(documentVersions.status, "published"));
          return {
            invitation: {
              ...invitation,
              loanVersionId: invitation.loanVersionId,
            },
            loan: {
              id: loan.id,
              status: loan.status,
              currentVersionId: loan.currentVersionId,
            },
            version,
            documents,
          };
        },
        async saveBorrowerData(loanId, data) {
          await tx.update(loans).set(data).where(eq(loans.id, loanId));
        },
        async createConsent(data) {
          await tx.insert(consentRecords).values({
            subjectType: "borrower",
            subjectId: data.borrowerId,
            loanId: data.loanId,
            documentVersionId: data.documentVersionId,
            acceptedAt: data.acceptedAt,
            contextJson: {},
          });
        },
        async createDocumentSnapshot(data) {
          await tx.insert(loanDocumentSnapshots).values(data);
        },
        async transitionLoanStatus(loanId, from, to) {
          const [row] = await tx
            .update(loans)
            .set({ status: to })
            .where(and(eq(loans.id, loanId), eq(loans.status, from)))
            .returning({ id: loans.id });
          if (row) await tx.insert(loanEvents).values({ loanId, type: "loan_status_changed", data: { from, to } });
          return Boolean(row);
        },
        async revokeInvitation(id) {
          await tx
            .update(loanInvitations)
            .set({ revokedAt: new Date() })
            .where(eq(loanInvitations.id, id));
        },
        async createDisbursement(data) {
          const [row] = await tx
            .insert(loanDisbursements)
            .values({ ...data, status: "pending" })
            .returning();
          await tx.insert(loanEvents).values({ loanId: data.loanId, type: "disbursement_recorded", data: { disbursementId: row.id, amount: data.amount, method: data.method, disbursedAt: data.disbursedAt.toISOString() } });
          return row;
        },
        async getDisbursement(id) {
          const [row] = await tx
            .select()
            .from(loanDisbursements)
            .where(eq(loanDisbursements.id, id));
          if (!row) throw new Error("Disbursement unavailable");
          return row;
        },
        async confirmDisbursement(id, confirmedAt) {
          const [row] = await tx
            .update(loanDisbursements)
            .set({ status: "confirmed", confirmedAt })
            .where(
              and(
                eq(loanDisbursements.id, id),
                eq(loanDisbursements.status, "pending"),
              ),
            )
            .returning();
          if (!row) throw new Error("Disbursement unavailable");
          await tx.insert(loanEvents).values({ loanId: row.loanId, type: "disbursement_confirmed", data: { disbursementId: row.id, confirmedAt: confirmedAt.toISOString() } });
          return row;
        },
        async getLoanForDisbursement(loanId) {
          const [loan] = await tx
            .select({ status: loans.status, amount: loans.amount })
            .from(loans)
            .where(eq(loans.id, loanId));
          if (!loan) throw new Error("Loan unavailable");
          return loan;
        },
      }),
    );
  },
};
