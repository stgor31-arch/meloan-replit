import { createHash, createHmac, randomBytes, randomInt } from "node:crypto";

export interface InvitationSecrets {
  token: string;
  tokenHash: string;
  shortCode: string;
  shortCodeHash: string;
}

export function hashInvitationSecret(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export function hashInvitationShortCode(code: string, pepper: string): string {
  if (!pepper) throw new Error("Invitation code pepper is required");
  return createHmac("sha256", pepper).update(code).digest("hex");
}

export function createInvitationSecrets(pepper: string): InvitationSecrets {
  const token = randomBytes(32).toString("base64url");
  const shortCode = randomInt(0, 1_000_000).toString().padStart(6, "0");
  return {
    token,
    tokenHash: hashInvitationSecret(token),
    shortCode,
    shortCodeHash: hashInvitationShortCode(shortCode, pepper),
  };
}

export type InvitationAvailability = "active" | "expired" | "revoked";

export function getInvitationAvailability(
  invitation: { expiresAt: Date; revokedAt: Date | null },
  now = new Date(),
): InvitationAvailability {
  if (invitation.revokedAt) return "revoked";
  if (invitation.expiresAt.getTime() <= now.getTime()) return "expired";
  return "active";
}
