import { describe, expect, it } from "vitest";
import {
  getBorrowerAccessGrant,
  grantBorrowerAccess,
  promoteBorrowerAccess,
} from "./borrower-session";

describe("borrower session access", () => {
  it("stores an invitation-scoped grant for a specific loan", () => {
    const request: any = { session: {} };

    grantBorrowerAccess(request, "loan-1", "invitation-1");

    expect(getBorrowerAccessGrant(request, "loan-1")).toEqual({
      loanId: "loan-1",
      invitationId: "invitation-1",
      kind: "invitation",
    });
    expect(getBorrowerAccessGrant(request, "loan-2")).toBeUndefined();
  });

  it("promotes invitation access to durable loan access after acceptance", () => {
    const request: any = { session: {} };
    grantBorrowerAccess(request, "loan-1", "invitation-1");

    promoteBorrowerAccess(request, "loan-1");

    expect(getBorrowerAccessGrant(request, "loan-1")).toEqual({
      loanId: "loan-1",
      invitationId: "invitation-1",
      kind: "loan",
    });
  });
});
