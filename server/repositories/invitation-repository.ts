import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import {
  documentVersions,
  loanInvitations,
  loanEvents,
  loans,
  loanVersions,
} from "@shared/schema";
import { db } from "../db";
import { storage } from "../storage";
import { getInvitationPurposeForStatus } from "../domain/invitations";
import { borrowerDeviceRepository } from "./borrower-device-repository";
import type {
  InvitationRepository,
  StoredInvitation,
} from "../routes/invitations";

function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

interface InvitationRepositoryDependencies {
  database: typeof db;
  storage: typeof storage;
  now?: () => Date;
}

export function createInvitationRepository({
  database,
  storage: repositoryStorage,
  now = () => new Date(),
}: InvitationRepositoryDependencies): InvitationRepository {
  return {
    validateDeviceGrant: (deviceId,loanId,now) => borrowerDeviceRepository.validateDeviceGrant(deviceId,loanId,now),
    async create(input) {
      return database.transaction(async (tx) => {
        const [loan] = await tx
          .select({ currentVersionId: loans.currentVersionId, status: loans.status })
          .from(loans)
          .where(eq(loans.id, input.loanId))
          .for("update");
        if (!loan?.currentVersionId) throw new Error("Loan version unavailable");
        const purpose = getInvitationPurposeForStatus(loan.status);
        if (!purpose) throw new Error("Loan cannot be invited");
        if (loan.status === "draft" || loan.status === "change_requested") {
          const [transitioned] = await tx
            .update(loans)
            .set({ status: "invitation_sent" })
            .where(and(
              eq(loans.id, input.loanId),
              inArray(loans.status, ["draft", "change_requested"]),
            ))
            .returning({ id: loans.id });
          if (!transitioned) throw new Error("Loan cannot be invited");
        }
        await tx
          .update(loanInvitations)
          .set({ revokedAt: now() })
          .where(and(
            eq(loanInvitations.loanId, input.loanId),
            isNull(loanInvitations.revokedAt),
          ));
        const [row] = await tx
          .insert(loanInvitations)
          .values({
            ...input,
            purpose,
            loanVersionId: loan.currentVersionId,
          })
          .returning();
        await tx.insert(loanEvents).values({
          loanId: input.loanId,
          type: "invitation_created",
          data: {
            invitationId: row.id,
            loanVersionId: row.loanVersionId,
            purpose: row.purpose,
            expiresAt: row.expiresAt.toISOString(),
          },
        });
        return row;
      });
    },
    async findByTokenHash(tokenHash) {
      const [row] = await database
        .select()
        .from(loanInvitations)
        .where(eq(loanInvitations.tokenHash, tokenHash));
      return row;
    },
    async findById(id) {
      const [row] = await database
        .select()
        .from(loanInvitations)
        .where(eq(loanInvitations.id, id));
      return row;
    },
    async findByPhoneAndCodeHash(phone, shortCodeHash) {
      const candidates = await database
        .select()
        .from(loanInvitations)
        .where(eq(loanInvitations.shortCodeHash, shortCodeHash))
        .orderBy(desc(loanInvitations.createdAt));
      const normalizedPhone = normalizePhone(phone);
      for (const invitation of candidates) {
        const [loan] = await database
          .select({ borrowerContact: loans.borrowerContact })
          .from(loans)
          .where(eq(loans.id, invitation.loanId));
        if (loan && normalizePhone(loan.borrowerContact) === normalizedPhone) {
          return invitation;
        }
      }
      return undefined;
    },
    async markViewed(id, viewedAt) {
      return database.transaction(async (tx) => {
        const [row] = await tx
          .update(loanInvitations)
          .set({ viewedAt })
          .where(eq(loanInvitations.id, id))
          .returning();
        if (row) {
          await tx
            .update(loans)
            .set({ status: "invitation_viewed" })
            .where(and(eq(loans.id, row.loanId), eq(loans.status, "invitation_sent")));
          await tx.insert(loanEvents).values({
            loanId: row.loanId,
            type: "invitation_viewed",
            data: { invitationId: row.id, viewedAt: viewedAt.toISOString() },
          });
        }
        return row;
      });
    },
    async revoke(id, revokedAt) {
      const [row] = await database
        .update(loanInvitations)
        .set({ revokedAt })
        .where(eq(loanInvitations.id, id))
        .returning();
      return row;
    },
    async getPublicLoan(loanId, loanVersionId) {
      const loan = await repositoryStorage.getLoan(loanId);
      if (!loan) return undefined;
      const lenderProfile = loan.lenderProfileId
        ? await repositoryStorage.getLenderProfile(loan.lenderProfileId)
        : undefined;
      if (loan.currentVersionId !== loanVersionId) return undefined;
      const [loanVersion] = await database
        .select()
        .from(loanVersions)
        .where(and(eq(loanVersions.id, loanVersionId), eq(loanVersions.loanId, loanId)));
      if (!loanVersion) return undefined;
      const documents = await database
        .select({
          id: documentVersions.id,
          type: documentVersions.type,
          version: documentVersions.version,
          title: documentVersions.title,
          content: documentVersions.content,
          contentHash: documentVersions.contentHash,
        })
        .from(documentVersions)
        .where(eq(documentVersions.status, "published"));
      const {
        borrowerPassport: _borrowerPassport,
        borrowerAddress: _borrowerAddress,
        borrowerContact: _borrowerContact,
        lenderProfileId: _lenderProfileId,
        ...publicLoan
      } = loan;
      return {
        ...publicLoan,
        loanVersion,
        documents,
        lenderProfile: lenderProfile
          ? {
              name: lenderProfile.name,
              passport: lenderProfile.passport,
              address: lenderProfile.address,
              phone: lenderProfile.phone,
              paymentMethod: lenderProfile.paymentMethod,
              sbpPhone: lenderProfile.sbpPhone,
              bankDetails: lenderProfile.bankDetails,
              paymentComment: lenderProfile.paymentComment,
            }
          : null,
      };
    },
  };
}

export const invitationRepository = createInvitationRepository({
  database: db,
  storage,
});
