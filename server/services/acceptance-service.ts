export class LoanAcceptanceConflictError extends Error {
  constructor() {
    super("Loan cannot be accepted");
  }
}

interface AcceptanceRepository<TLoan extends { id: string; status: string }> {
  acceptPendingLoan(
    id: string,
    data: {
      borrowerPassport: string;
      borrowerAddress: string;
      signedAt: string;
    },
  ): Promise<TLoan | undefined>;
  getLoan(id: string): Promise<TLoan | undefined>;
}

export async function acceptLoanIdempotently<
  TLoan extends { id: string; status: string },
>(
  repository: AcceptanceRepository<TLoan>,
  loanId: string,
  data: {
    borrowerPassport: string;
    borrowerAddress: string;
    signedAt: string;
  },
  promoteAccess: () => void,
): Promise<TLoan> {
  const accepted = await repository.acceptPendingLoan(loanId, data);
  if (accepted) {
    promoteAccess();
    return accepted;
  }

  const existing = await repository.getLoan(loanId);
  if (existing?.status === "active") {
    promoteAccess();
    return existing;
  }
  throw new LoanAcceptanceConflictError();
}
