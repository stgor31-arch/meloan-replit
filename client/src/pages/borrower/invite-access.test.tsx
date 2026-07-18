// @vitest-environment jsdom

import React from "react";
import { fireEvent, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithQueryClient } from "@/test/render";
import BorrowerInvite from "./invite";
import {
  acceptInvitationTerms,
  getInvitation,
  markInvitationViewed,
} from "@/lib/api";

const setLocation = vi.fn();
const setCurrentBorrowerLoanId = vi.fn();
const setCurrentUser = vi.fn();

vi.mock("wouter", async () => {
  const actual = await vi.importActual<typeof import("wouter")>("wouter");
  return {
    ...actual,
    useRoute: () => [true, { token: "access-token" }] as const,
    useLocation: () => ["/invite/access-token", setLocation] as const,
  };
});

vi.mock("@/lib/store", () => ({
  useStore: () => ({ setCurrentBorrowerLoanId, setCurrentUser }),
}));

vi.mock("@/components/layout", () => ({
  MobileLayout: ({ children }: { children: React.ReactNode }) => <main>{children}</main>,
}));

vi.mock("@/lib/api", () => ({
  getInvitation: vi.fn(),
  markInvitationViewed: vi.fn(),
  acceptInvitationTerms: vi.fn(),
  rejectInvitation: vi.fn(),
  requestInvitationChange: vi.fn(),
}));

vi.mock("./invite/terms", () => ({
  InvitationTermsStep: () => <div data-testid="agreement-step">Agreement flow</div>,
}));

describe("BorrowerInvite loan-access invitation", () => {
  beforeEach(() => {
    setLocation.mockClear();
    setCurrentBorrowerLoanId.mockClear();
    setCurrentUser.mockClear();
    vi.mocked(markInvitationViewed).mockReset().mockResolvedValue({});
    vi.mocked(acceptInvitationTerms).mockReset();
    vi.mocked(getInvitation).mockReset().mockResolvedValue({
      invitationId: "invitation-1",
      purpose: "loan_access",
      loan: {
        id: "loan-42",
        borrowerName: "Иван Иванов",
      },
    });
  });

  it("routes a borrower directly to the existing loan without agreement acceptance", async () => {
    renderWithQueryClient(<BorrowerInvite />);

    expect(
      await screen.findByRole("heading", { name: "Доступ к займу открыт" }),
    ).toBeVisible();
    expect(setCurrentBorrowerLoanId).toHaveBeenCalledWith("loan-42");
    expect(setCurrentUser).toHaveBeenCalledWith("borrower");
    expect(screen.queryByTestId("agreement-step")).not.toBeInTheDocument();
    expect(acceptInvitationTerms).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Открыть займ" }));
    expect(setLocation).toHaveBeenCalledWith("/borrower/overview");
  });
});
