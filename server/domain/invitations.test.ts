import { describe, expect, it } from "vitest";
import {
  createInvitationSecrets,
  getInvitationAvailability,
  getInvitationPurposeForStatus,
  hashInvitationSecret,
  hashInvitationShortCode,
} from "./invitations";

describe("loan invitations", () => {
  it("generates raw secrets while exposing only deterministic hashes for storage", () => {
    const invitation = createInvitationSecrets("test-pepper");

    expect(invitation.token).toMatch(/^[A-Za-z0-9_-]{40,}$/);
    expect(invitation.shortCode).toMatch(/^\d{6}$/);
    expect(invitation.tokenHash).toBe(hashInvitationSecret(invitation.token));
    expect(invitation.shortCodeHash).toBe(
      hashInvitationShortCode(invitation.shortCode, "test-pepper"),
    );
    expect(invitation.tokenHash).not.toContain(invitation.token);
  });

  it("uses a server-side pepper for short-code hashes", () => {
    expect(hashInvitationShortCode("123456", "pepper-a")).not.toBe(
      hashInvitationShortCode("123456", "pepper-b"),
    );
  });

  it("marks active, expired, and revoked invitations correctly", () => {
    const now = new Date("2026-07-16T12:00:00.000Z");

    expect(
      getInvitationAvailability(
        { expiresAt: new Date("2026-07-17T12:00:00.000Z"), revokedAt: null },
        now,
      ),
    ).toBe("active");
    expect(
      getInvitationAvailability(
        { expiresAt: new Date("2026-07-15T12:00:00.000Z"), revokedAt: null },
        now,
      ),
    ).toBe("expired");
    expect(
      getInvitationAvailability(
        {
          expiresAt: new Date("2026-07-17T12:00:00.000Z"),
          revokedAt: new Date("2026-07-16T11:00:00.000Z"),
        },
        now,
      ),
    ).toBe("revoked");
  });

  it("maps loan statuses to the only permitted invitation purpose", () => {
    expect(getInvitationPurposeForStatus("draft")).toBe("agreement");
    expect(getInvitationPurposeForStatus("invitation_sent")).toBe("agreement");
    expect(getInvitationPurposeForStatus("active")).toBe("loan_access");
    expect(getInvitationPurposeForStatus("overdue")).toBe("loan_access");
    expect(getInvitationPurposeForStatus("closed")).toBeNull();
  });
});
