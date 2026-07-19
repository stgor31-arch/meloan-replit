import type { Express, RequestHandler } from "express";
import { z } from "zod";
import { hashInvitationSecret } from "../domain/invitations";
import { setSensitiveInvitationCacheControl } from "../middleware/invitation-cache";
import type { InvitationRepository } from "./invitations";
import {
  acceptVersionedLoanTerms,
  confirmDisbursementReceipt,
  createLoanDisbursement,
  rejectLoanTerms,
  requestLoanTermsChange,
  type VersionedAcceptanceRepository,
} from "../services/acceptance-service";

interface AcceptanceRouteDependencies {
  repository: VersionedAcceptanceRepository;
  invitations: InvitationRepository;
  requireAuth: RequestHandler;
  getUserId(req: unknown): string;
  getBorrowerId(req: unknown): string;
  verifyLoanOwner(userId: string, loanId: string): Promise<boolean>;
  hasBorrowerAccess(req: unknown, loanId: string): Promise<boolean>;
  promoteBorrowerAccess(req: unknown, loanId: string): void;
}

const acceptSchema = z.object({
  loanVersionId: z.string().min(1),
  borrowerPassport: z.string().min(1),
  borrowerAddress: z.string().min(1),
  acceptedDocumentVersionIds: z.array(z.string().min(1)).min(1),
});
const reasonSchema = z.object({ reason: z.string().trim().min(1).max(2000) });
const disbursementSchema = z.object({
  amount: z.number().int().positive(),
  method: z.string().trim().min(1).max(100),
  reference: z.string().trim().max(500).default(""),
  disbursedAt: z.coerce.date(),
});

export function registerAcceptanceRoutes(
  app: Express,
  dependencies: AcceptanceRouteDependencies,
): void {
  app.post("/api/invitations/:token/accept", setSensitiveInvitationCacheControl, async (req, res) => {
    try {
      const invitation = await dependencies.invitations.findByTokenHash(
        hashInvitationSecret(req.params.token),
      );
      if (!invitation) return res.status(404).json({ message: "Invitation unavailable" });
      if (invitation.purpose === "loan_access") {
        return res.status(409).json({ message: "Invitation does not require agreement" });
      }
      if (!(await dependencies.hasBorrowerAccess(req, invitation.loanId))) {
        return res.status(403).json({ message: "Invitation required" });
      }
      const input = acceptSchema.parse(req.body);
      const result = await acceptVersionedLoanTerms(dependencies.repository, {
        invitationId: invitation.id,
        borrowerId: dependencies.getBorrowerId(req),
        acceptedAt: new Date(),
        ...input,
      });
      dependencies.promoteBorrowerAccess(req, invitation.loanId);
      res.json(result);
    } catch {
      console.error("Versioned acceptance failed");
      res.status(409).json({ message: "Loan terms cannot be accepted" });
    }
  });

  app.post(
    "/api/invitations/:token/request-change",
    setSensitiveInvitationCacheControl,
    async (req, res) => {
      try {
        const invitation = await dependencies.invitations.findByTokenHash(
          hashInvitationSecret(req.params.token),
        );
        if (!invitation) return res.status(404).json({ message: "Invitation unavailable" });
        if (invitation.purpose === "loan_access") {
          return res.status(409).json({ message: "Invitation does not require agreement" });
        }
        if (!(await dependencies.hasBorrowerAccess(req, invitation.loanId))) {
          return res.status(403).json({ message: "Invitation required" });
        }
        const { reason } = reasonSchema.parse(req.body);
        res.json(await requestLoanTermsChange(dependencies.repository, {
          invitationId: invitation.id,
          reason,
        }));
      } catch {
        console.error("Request loan change failed");
        res.status(409).json({ message: "Change cannot be requested" });
      }
    },
  );

  app.post("/api/invitations/:token/reject", setSensitiveInvitationCacheControl, async (req, res) => {
    try {
      const invitation = await dependencies.invitations.findByTokenHash(
        hashInvitationSecret(req.params.token),
      );
      if (!invitation) return res.status(404).json({ message: "Invitation unavailable" });
      if (invitation.purpose === "loan_access") {
        return res.status(409).json({ message: "Invitation does not require agreement" });
      }
      if (!(await dependencies.hasBorrowerAccess(req, invitation.loanId))) {
        return res.status(403).json({ message: "Invitation required" });
      }
      const reason = z.object({ reason: z.string().max(2000).optional() }).parse(req.body).reason;
      res.json(await rejectLoanTerms(dependencies.repository, {
        invitationId: invitation.id,
        reason,
      }));
    } catch {
      console.error("Reject loan failed");
      res.status(409).json({ message: "Loan cannot be rejected" });
    }
  });

  app.post("/api/loans/:id/disbursements", dependencies.requireAuth, async (req, res) => {
    try {
      const userId = dependencies.getUserId(req);
      if (!(await dependencies.verifyLoanOwner(userId, req.params.id))) {
        return res.status(403).json({ message: "Forbidden" });
      }
      const input = disbursementSchema.parse(req.body);
      res.status(201).json(await createLoanDisbursement(dependencies.repository, {
        loanId: req.params.id,
        ...input,
      }));
    } catch {
      console.error("Create disbursement failed");
      res.status(409).json({ message: "Disbursement cannot be recorded" });
    }
  });

  app.post(
    "/api/loans/:id/disbursements/:disbursementId/confirm-receipt",
    async (req, res) => {
      try {
        if (!(await dependencies.hasBorrowerAccess(req, req.params.id))) {
          return res.status(403).json({ message: "Borrower access required" });
        }
        res.json(await confirmDisbursementReceipt(dependencies.repository, {
          loanId: req.params.id,
          disbursementId: req.params.disbursementId,
          confirmedAt: new Date(),
        }));
      } catch {
        console.error("Confirm disbursement receipt failed");
        res.status(409).json({ message: "Receipt cannot be confirmed" });
      }
    },
  );
}
