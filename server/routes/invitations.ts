import type { Express, Request, RequestHandler } from "express";
import { ENROLLMENT_TTL_MS, type EnrollmentProof } from "../domain/remembered-borrower";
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
import { setSensitiveInvitationCacheControl } from "../middleware/invitation-cache";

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
  validateDeviceGrant?(deviceId: string, loanId: string, now: Date): Promise<boolean>;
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
  rememberedDevicesEnabled?: boolean;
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

function proofFor(req: Request): EnrollmentProof | undefined { return (req as any).session?.borrowerEnrollment; }
function sameVerifiedInvitation(req: Request, invitation: StoredInvitation, now: Date): boolean {
  const proof=proofFor(req);
  return !!proof && proof.loanId === invitation.loanId && proof.invitationId === invitation.id && now.getTime() >= proof.verifiedAt && now.getTime() - proof.verifiedAt < ENROLLMENT_TTL_MS;
}
function recordVerifiedInvitation(req: Request, invitation: StoredInvitation, now: Date): void {
  if (!(req as any).session) throw new Error("Session unavailable");
  (req as any).session.borrowerEnrollment = {loanId:invitation.loanId,invitationId:invitation.id,verifiedAt:now.getTime()} satisfies EnrollmentProof;
}

const unavailableBody = { message: "Invitation unavailable" };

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

  app.use(setSensitiveInvitationCacheControl);

  app.post(
    "/api/loans/:id/invitations",
    setSensitiveInvitationCacheControl,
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
          ...(dependencies.rememberedDevicesEnabled ? { rememberedDevicesEnabled: true } : {}),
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
    if (dependencies.rememberedDevicesEnabled && req.isAuthenticated?.()) return res.json({requiresSignOut:true, purpose:invitation.purpose});
    if (dependencies.rememberedDevicesEnabled && !sameVerifiedInvitation(req, invitation, now())) {
      return res.json({ invitationId: invitation.id, purpose: invitation.purpose, requiresVerification: true });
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
    res.json({ invitationId: invitation.id, purpose: invitation.purpose, loan, ...(dependencies.rememberedDevicesEnabled ? { rememberedDevicesEnabled: true } : {}) });
  });

  app.post("/api/invitations/:token/verify", async (req, res) => {
    if (!dependencies.rememberedDevicesEnabled) return res.status(404).json(unavailableBody);
    if(req.isAuthenticated?.()) return res.status(403).json(unavailableBody);
    try {
      const input = lookupCodeSchema.parse(req.body);
      const phone = normalizePhone(input.phone);
      const invitation = await dependencies.repository.findByTokenHash(hashInvitationSecret(req.params.token));
      if (!invitation || getInvitationAvailability(invitation, now()) !== "active") return res.status(404).json(unavailableBody);
      if (!(await limiter.consume(`device-enroll-ip:${req.ip}`)) || !(await limiter.consume(`device-enroll-invite:${invitation.id}`))) return res.status(429).json({message:"Too many attempts"});
      const match = await dependencies.repository.findByPhoneAndCodeHash(phone, hashInvitationShortCode(input.code, dependencies.shortCodePepper));
      if (!match || match.id !== invitation.id || getInvitationAvailability(match, now()) !== "active") return res.status(404).json(unavailableBody);
      recordVerifiedInvitation(req, invitation, now());
      res.json({success:true});
    } catch { res.status(400).json({message:"Invalid verification"}); }
  });

  app.post("/api/invitations/:token/view", async (req, res) => {
    const invitation = await dependencies.repository.findByTokenHash(
      hashInvitationSecret(req.params.token),
    );
    if (!invitation) return res.status(404).json(unavailableBody);
    if (getInvitationAvailability(invitation, now()) !== "active") {
      return res.status(410).json(unavailableBody);
    }
    if (dependencies.rememberedDevicesEnabled && !sameVerifiedInvitation(req, invitation, now())) return res.status(403).json(unavailableBody);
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
    if(dependencies.rememberedDevicesEnabled && req.isAuthenticated?.()) return res.status(403).json(unavailableBody);
    try {
      const input = lookupCodeSchema.parse(req.body);
      const phone = normalizePhone(input.phone);
      const rateKey = `${req.ip}:${phone}`;
      if (dependencies.rememberedDevicesEnabled && !(await limiter.consume(`device-lookup-phone:${hashInvitationShortCode(phone,dependencies.shortCodePepper)}`))) return res.status(429).json({message:"Too many attempts"});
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
      if (dependencies.rememberedDevicesEnabled) recordVerifiedInvitation(req, invitation, now());
      dependencies.grantBorrowerAccess(req, invitation.loanId, invitation.id);
      if (invitation.purpose === "loan_access") {
        dependencies.promoteBorrowerAccess(req, invitation.loanId);
      }
      res.json({ invitationId: invitation.id, purpose: invitation.purpose, loan, ...(dependencies.rememberedDevicesEnabled ? { rememberedDevicesEnabled: true } : {}) });
    } catch {
      res.status(400).json({ message: "Invalid lookup" });
    }
  });

  app.get("/api/loans/by-phone/:phone", (_req, res) => {
    res.status(404).json({ message: "Invitation code required" });
  });
}
