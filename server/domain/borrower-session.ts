export interface BorrowerAccessGrant {
  loanId: string;
  invitationId: string;
  kind: "invitation" | "loan";
  deviceId?: string;
  expiresAt?: number;
}

interface BorrowerSessionRequest {
  session?: {
    borrowerAccess?: BorrowerAccessGrant[];
  };
}

export function grantBorrowerAccess(
  request: BorrowerSessionRequest,
  loanId: string,
  invitationId: string,
): void {
  if (!request.session) {
    throw new Error("Borrower session is unavailable");
  }
  const grants = request.session.borrowerAccess ?? [];
  request.session.borrowerAccess = [
    ...grants.filter((grant) => grant.loanId !== loanId),
    { loanId, invitationId, kind: "invitation" },
  ];
}

export function promoteBorrowerAccess(
  request: BorrowerSessionRequest,
  loanId: string,
): void {
  const grant = getBorrowerAccessGrant(request, loanId);
  if (!grant || !request.session) {
    throw new Error("Borrower access grant is unavailable");
  }
  request.session.borrowerAccess = [
    ...(request.session.borrowerAccess ?? []).filter(
      (item) => item.loanId !== loanId,
    ),
    { ...grant, kind: "loan" },
  ];
}

export function getBorrowerAccessGrant(
  request: BorrowerSessionRequest,
  loanId: string,
): BorrowerAccessGrant | undefined {
  return request.session?.borrowerAccess?.find(
    (grant) => grant.loanId === loanId,
  );
}
