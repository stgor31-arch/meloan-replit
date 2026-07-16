import { desc, eq } from "drizzle-orm";
import { loanInvitations, loans } from "@shared/schema";
import { db } from "../db";
import { storage } from "../storage";
import type {
  InvitationRepository,
  StoredInvitation,
} from "../routes/invitations";

function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

export const invitationRepository: InvitationRepository = {
  async create(input) {
    const [row] = await db.insert(loanInvitations).values(input).returning();
    return row;
  },
  async findByTokenHash(tokenHash) {
    const [row] = await db
      .select()
      .from(loanInvitations)
      .where(eq(loanInvitations.tokenHash, tokenHash));
    return row;
  },
  async findById(id) {
    const [row] = await db
      .select()
      .from(loanInvitations)
      .where(eq(loanInvitations.id, id));
    return row;
  },
  async findByPhoneAndCodeHash(phone, shortCodeHash) {
    const candidates = await db
      .select()
      .from(loanInvitations)
      .where(eq(loanInvitations.shortCodeHash, shortCodeHash))
      .orderBy(desc(loanInvitations.createdAt));
    const normalizedPhone = normalizePhone(phone);
    for (const invitation of candidates) {
      const [loan] = await db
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
    const [row] = await db
      .update(loanInvitations)
      .set({ viewedAt })
      .where(eq(loanInvitations.id, id))
      .returning();
    return row;
  },
  async revoke(id, revokedAt) {
    const [row] = await db
      .update(loanInvitations)
      .set({ revokedAt })
      .where(eq(loanInvitations.id, id))
      .returning();
    return row;
  },
  async getPublicLoan(loanId) {
    const loan = await storage.getLoan(loanId);
    if (!loan) return undefined;
    const lenderProfile = loan.lenderProfileId
      ? await storage.getLenderProfile(loan.lenderProfileId)
      : undefined;
    const {
      borrowerPassport: _borrowerPassport,
      borrowerAddress: _borrowerAddress,
      borrowerContact: _borrowerContact,
      lenderProfileId: _lenderProfileId,
      ...publicLoan
    } = loan;
    return {
      ...publicLoan,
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
