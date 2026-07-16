import { describe, expect, it } from "vitest";
import { hasActiveBorrowerAccess } from "./borrower-access";

describe("hasActiveBorrowerAccess", () => {
  it("requires a session grant linked to an active invitation", async () => {
    const request: any = {
      session: {
        borrowerAccess: [
          { loanId: "loan-1", invitationId: "invitation-1" },
        ],
      },
    };
    const repository = {
      findById: async () => ({
        id: "invitation-1",
        loanId: "loan-1",
        expiresAt: new Date("2026-07-17T12:00:00.000Z"),
        revokedAt: null,
      }),
    };

    await expect(
      hasActiveBorrowerAccess(
        request,
        "loan-1",
        repository,
        new Date("2026-07-16T12:00:00.000Z"),
      ),
    ).resolves.toBe(true);
    await expect(
      hasActiveBorrowerAccess(
        request,
        "loan-2",
        repository,
        new Date("2026-07-16T12:00:00.000Z"),
      ),
    ).resolves.toBe(false);
  });

  it("denies a revoked invitation even when the session grant remains", async () => {
    const request: any = {
      session: {
        borrowerAccess: [
          { loanId: "loan-1", invitationId: "invitation-1" },
        ],
      },
    };
    const repository = {
      findById: async () => ({
        id: "invitation-1",
        loanId: "loan-1",
        expiresAt: new Date("2026-07-17T12:00:00.000Z"),
        revokedAt: new Date("2026-07-16T11:00:00.000Z"),
      }),
    };

    await expect(
      hasActiveBorrowerAccess(
        request,
        "loan-1",
        repository,
        new Date("2026-07-16T12:00:00.000Z"),
      ),
    ).resolves.toBe(false);
  });

  it("keeps durable loan access after the invitation expires", async () => {
    const request: any = {
      session: {
        borrowerAccess: [
          {
            loanId: "loan-1",
            invitationId: "invitation-1",
            kind: "loan",
          },
        ],
      },
    };

    await expect(
      hasActiveBorrowerAccess(
        request,
        "loan-1",
        {
          findById: async () => ({
            id: "invitation-1",
            loanId: "loan-1",
            expiresAt: new Date("2026-07-15T12:00:00.000Z"),
            revokedAt: null,
          }),
        },
        new Date("2026-07-16T12:00:00.000Z"),
      ),
    ).resolves.toBe(true);
  });
});
