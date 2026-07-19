import type { Express, RequestHandler } from "express";
import { z } from "zod";
import {
  createInvitationSecrets,
  getInvitationAvailability,
  hashInvitationSecret,
  hashInvitationShortCode,
} from "../domain/invitations";
import type { InvitationPurpose } from "../domain/invitations";
import {
  createFixedWindowRateLimiter,
  type FixedWindowRateLimiter,
} from "../middleware/rate-limit";

export interface StoredInvitation {
  id: string;
  loanId: string;
  loanVersionId: string;
  purpose: InvitationPurpose;
  tokenHash: string;
  shortCodeHash: string;
  expiresAt: Date;
  revokedAt: Date | null;
  viewedAt: Date | null;
  createdAt: Date;
}

export interface InvitationRepository {
  create(input: Omit<StoredInvitation, "id" | "createdAt" | "viewedAt" | "revokedAt" | "loanVersionId" | "purpose">): Promise<StoredInvitation>;
  findByTokenHash(tokenHash: string): Promise<StoredInvitation | undefined>;
  findById(id: string): Promise<StoredInvitation | undefined>;
  findByPhoneAndCodeHash(phone: string, shortCodeHash: string): Promise<StoredInvitation | undefined>;
  markViewed(id: string, viewedAt: Date): Promise<StoredInvitation | undefined>;
  revoke(id: string, revokedAt: Date): Promise<StoredInvitation | undefined>;
  getPublicLoan(loanId: string, loanVersionId: string): Promise<Record<string, unknown> | undefined>;
}

interface InvitationRouteDependencies {
  repository: InvitationRepository;
  requireAuth: RequestHandler;
  getUserId(req: unknown): string;
  verifyLoanOwner(userId: string, loanId: string): Promise<boolean>;
  lookupRateLimiter?: FixedWindowRateLimiter;
  now?: () => Date;
  shortCodePepper: string;
  grantBorrowerAccess(req: unknown, loanId: string, invitationId: string): void;
  promoteBorrowerAccess(req: unknown, loanId: string): void;
}

const createInvitationSchema = z.object({
  expiresInHours: z.number().int().min(1).max(24 * 30).default(72),
});
const lookupCodeSchema = z.object({
  phone: z.string().min(10),
  code: z.string().regex(/^\d{6}$/),
});

const unavailableBody = { message: "Invitation unavailable" };

export const preventInvitationCaching: RequestHandler = (_req, res, next) => {
  res.setHeader("Cache-Control", "no-store, private");
  next();
};

function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  return digits.length >= 10 ? `+7${digits.slice(-10)}` : phone.trim();
}

export function registerInvitationRoutes(
  app: Express,
  dependencies: InvitationRouteDependencies,
): void {
  const now = dependencies.now ?? (() => new Date());
  const limiter =
    dependencies.lookupRateLimiter ??
    createFixedWindowRateLimiter({ limit: 5, windowMs: 15 * 60_000 });

  app.use("/api/invitations", preventInvitationCaching);

  app.post(
    "/api/loans/:id/invitations",
    preventInvitationCaching,
    dependencies.requireAuth,
    async (req, res) => {
      try {
        const userId = dependencies.getUserId(req);
        if (!(await dependencies.verifyLoanOwner(userId, req.params.id))) {
          return res.status(403).json({ message: "Forbidden" });
        }
        const { expiresInHours } = createInvitationSchema.parse(req.body);
        const secrets = createInvitationSecrets(dependencies.shortCodePepper);
        const createdAt = now();
        const invitation = await dependencies.repository.create({
          loanId: req.params.id,
          tokenHash: secrets.tokenHash,
          shortCodeHash: secrets.shortCodeHash,
          expiresAt: new Date(createdAt.getTime() + expiresInHours * 60 * 60_000),
        });
        res.status(201).json({
          id: invitation.id,
          purpose: invitation.purpose,
          token: secrets.token,
          shortCode: secrets.shortCode,
          expiresAt: invitation.expiresAt,
        });
      } catch {
        res.status(400).json({ message: "Unable to create invitation" });
      }
    },
  );

  app.get("/api/invitations/:token", async (req, res) => {
    const invitation = await dependencies.repository.findByTokenHash(
      hashInvitationSecret(req.params.token),
    );
    if (!invitation) return res.status(404).json(unavailableBody);
    if (getInvitationAvailability(invitation, now()) !== "active") {
      return res.status(410).json(unavailableBody);
    }
    const loan = await dependencies.repository.getPublicLoan(
      invitation.loanId,
      invitation.loanVersionId,
    );
    if (!loan) return res.status(404).json(unavailableBody);
    dependencies.grantBorrowerAccess(req, invitation.loanId, invitation.id);
    if (invitation.purpose === "loan_access") {
      dependencies.promoteBorrowerAccess(req, invitation.loanId);
    }
    res.json({ invitationId: invitation.id, purpose: invitation.purpose, loan });
  });

  app.post("/api/invitations/:token/view", async (req, res) => {
    const invitation = await dependencies.repository.findByTokenHash(
      hashInvitationSecret(req.params.token),
    );
    if (!invitation) return res.status(404).json(unavailableBody);
    if (getInvitationAvailability(invitation, now()) !== "active") {
      return res.status(410).json(unavailableBody);
    }
    await dependencies.repository.markViewed(invitation.id, now());
    res.json({ success: true });
  });

  app.post("/api/invitations/:token/revoke", dependencies.requireAuth, async (req, res) => {
    const invitation = await dependencies.repository.findByTokenHash(
      hashInvitationSecret(req.params.token),
    );
    if (!invitation) return res.status(404).json(unavailableBody);
    const userId = dependencies.getUserId(req);
    if (!(await dependencies.verifyLoanOwner(userId, invitation.loanId))) {
      return res.status(403).json({ message: "Forbidden" });
    }
    await dependencies.repository.revoke(invitation.id, now());
    res.json({ success: true });
  });

  app.post("/api/invitations/lookup-code", async (req, res) => {
    try {
      const input = lookupCodeSchema.parse(req.body);
      const phone = normalizePhone(input.phone);
      const rateKey = `${req.ip}:${phone}`;
      if (!(await limiter.consume(rateKey))) {
        return res.status(429).json({ message: "Too many attempts" });
      }
      const invitation = await dependencies.repository.findByPhoneAndCodeHash(
        phone,
        hashInvitationShortCode(input.code, dependencies.shortCodePepper),
      );
      if (!invitation) return res.status(404).json(unavailableBody);
      if (getInvitationAvailability(invitation, now()) !== "active") {
        return res.status(410).json(unavailableBody);
      }
      const loan = await dependencies.repository.getPublicLoan(
        invitation.loanId,
        invitation.loanVersionId,
      );
      if (!loan) return res.status(404).json(unavailableBody);
      dependencies.grantBorrowerAccess(req, invitation.loanId, invitation.id);
      if (invitation.purpose === "loan_access") {
        dependencies.promoteBorrowerAccess(req, invitation.loanId);
      }
      res.json({ invitationId: invitation.id, purpose: invitation.purpose, loan });
    } catch {
      res.status(400).json({ message: "Invalid lookup" });
    }
  });

  app.get("/api/loans/by-phone/:phone", (_req, res) => {
    res.status(404).json({ message: "Invitation code required" });
  });
}
