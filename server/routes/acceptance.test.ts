import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createTestApp } from "../test/app-factory";
import type { InvitationRepository, StoredInvitation } from "./invitations";
import { registerAcceptanceRoutes } from "./acceptance";

function createLoanAccessInvitation(): StoredInvitation {
  return {
    id: "invitation-1",
    loanId: "loan-1",
    loanVersionId: "version-1",
    purpose: "loan_access",
    tokenHash: "stored-token-hash",
    shortCodeHash: "stored-code-hash",
    expiresAt: new Date("2026-07-19T12:00:00.000Z"),
    revokedAt: null,
    viewedAt: null,
    createdAt: new Date("2026-07-18T12:00:00.000Z"),
  };
}

function registerLoanAccessInvitation() {
  const invitation = createLoanAccessInvitation();
  const invitations = {
    findByTokenHash: vi.fn(async () => invitation),
  } as unknown as InvitationRepository;
  const hasBorrowerAccess = vi.fn(async () => true);
  const testApp = createTestApp((app) => {
    registerAcceptanceRoutes(app, {
      repository: {} as never,
      invitations,
      requireAuth: (_req, _res, next) => next(),
      getUserId: () => "lender-1",
      getBorrowerId: () => "borrower-1",
      verifyLoanOwner: async () => true,
      hasBorrowerAccess,
      promoteBorrowerAccess: vi.fn(),
    });
  });
  return { ...testApp, hasBorrowerAccess };
}

describe("agreement acceptance routes", () => {
  it.each([
    ["accept", {
      loanVersionId: "version-1",
      borrowerPassport: "passport",
      borrowerAddress: "address",
      acceptedDocumentVersionIds: ["document-1"],
    }],
    ["request-change", { reason: "Please change the term" }],
    ["reject", { reason: "No longer needed" }],
  ])("rejects loan-access invitations on /%s", async (action, body) => {
    const { app, hasBorrowerAccess } = registerLoanAccessInvitation();

    const response = await request(app)
      .post(`/api/invitations/access-token/${action}`)
      .send(body)
      .expect(409);

    expect(response.body).toEqual({
      message: "Invitation does not require agreement",
    });
    expect(response.headers["cache-control"]).toBe("no-store, private");
    expect(hasBorrowerAccess).not.toHaveBeenCalled();
  });
});
