import { describe, expect, it, vi } from "vitest";
import {
  acceptLoanIdempotently,
  LoanAcceptanceConflictError,
} from "./acceptance-service";

const acceptedLoan = { id: "loan-1", status: "active" };
const input = {
  borrowerPassport: "45 00 123456",
  borrowerAddress: "Москва",
  signedAt: "2026-07-16T12:00:00.000Z",
};

describe("acceptLoanIdempotently", () => {
  it("promotes borrower access when the atomic accept succeeds", async () => {
    const promote = vi.fn();
    const result = await acceptLoanIdempotently(
      {
        acceptPendingLoan: vi.fn().mockResolvedValue(acceptedLoan),
        getLoan: vi.fn(),
      },
      "loan-1",
      input,
      promote,
    );

    expect(result).toEqual(acceptedLoan);
    expect(promote).toHaveBeenCalledOnce();
  });

  it("also promotes access on a retry after the loan is already active", async () => {
    const promote = vi.fn();
    const result = await acceptLoanIdempotently(
      {
        acceptPendingLoan: vi.fn().mockResolvedValue(undefined),
        getLoan: vi.fn().mockResolvedValue(acceptedLoan),
      },
      "loan-1",
      input,
      promote,
    );

    expect(result).toEqual(acceptedLoan);
    expect(promote).toHaveBeenCalledOnce();
  });

  it("rejects acceptance when the loan is in another terminal state", async () => {
    await expect(
      acceptLoanIdempotently(
        {
          acceptPendingLoan: vi.fn().mockResolvedValue(undefined),
          getLoan: vi.fn().mockResolvedValue({
            id: "loan-1",
            status: "cancelled",
          }),
        },
        "loan-1",
        input,
        vi.fn(),
      ),
    ).rejects.toBeInstanceOf(LoanAcceptanceConflictError);
  });
});
