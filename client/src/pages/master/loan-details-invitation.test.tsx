// @vitest-environment jsdom

import React from "react";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithQueryClient } from "@/test/render";
import MasterLoanDetails from "./loan-details";

const { createLoanInvitation, getLoan, toast } = vi.hoisted(() => ({
  createLoanInvitation: vi.fn(),
  getLoan: vi.fn(),
  toast: vi.fn(),
}));

vi.mock("wouter", () => ({
  useRoute: () => [true, { id: "loan-1" }] as const,
}));

vi.mock("@/components/layout", () => ({
  MobileLayout: ({ children }: { children: React.ReactNode }) => <main>{children}</main>,
}));

vi.mock("@/components/ui/tooltip", () => ({
  Tooltip: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  TooltipTrigger: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  TooltipContent: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock("@/components/loans/invitation-share-dialog", () => ({
  InvitationShareDialog: ({ invitation, open }: any) =>
    open && invitation
      ? <div data-testid="invitation-dialog">{invitation.id} {invitation.shortCode}</div>
      : null,
}));

vi.mock("@/hooks/use-toast", () => ({
  useToast: () => ({ toast }),
}));

vi.mock("@/lib/queryClient", () => ({
  queryClient: { invalidateQueries: vi.fn() },
}));

vi.mock("@/lib/api", () => ({
  createLoanInvitation,
  getLoan,
  getPaymentRequests: vi.fn().mockResolvedValue([]),
  getLoanTimeline: vi.fn().mockResolvedValue([]),
  confirmPayment: vi.fn(),
  closeLoan: vi.fn(),
  createDisbursement: vi.fn(),
  previewPayment: vi.fn(),
  rateLoan: vi.fn(),
}));

function loan(status: string) {
  return {
    id: "loan-1",
    status,
    amount: 100_000,
    remainingAmount: 100_000,
    ratePercent: "20",
    monthlyPayment: 10_000,
    totalRepayment: 120_000,
    borrowerName: "Иван Иванов",
    borrowerContact: "+79990000000",
    frequency: "monthly",
    schedule: [],
  };
}

describe("loan invitation action", () => {
  beforeEach(() => {
    toast.mockClear();
    getLoan.mockReset().mockResolvedValue(loan("draft"));
    createLoanInvitation.mockReset().mockResolvedValue({
      id: "invitation-1",
      purpose: "agreement",
      token: "token-1",
      shortCode: "482731",
      expiresAt: "2026-07-19T12:00:00.000Z",
    });
  });

  it("creates exactly one invitation and opens its share dialog", async () => {
    renderWithQueryClient(<MasterLoanDetails />);

    const action = await screen.findByRole("button", { name: "Создать приглашение" });
    expect(
      screen.getByText("После создания вы получите ссылку и шестизначный код для заёмщика."),
    ).toBeVisible();
    expect(
      screen.queryByText("Будет создана новая ссылка и код; прежнее приглашение перестанет действовать"),
    ).not.toBeInTheDocument();
    fireEvent.click(action);

    await waitFor(() => expect(createLoanInvitation).toHaveBeenCalledTimes(1));
    expect(createLoanInvitation).toHaveBeenCalledWith("loan-1");
    expect(await screen.findByTestId("invitation-dialog")).toHaveTextContent("invitation-1");
  });

  it("uses the approved replacement warning for reissue statuses", async () => {
    getLoan.mockResolvedValueOnce(loan("invitation_sent"));
    renderWithQueryClient(<MasterLoanDetails />);

    expect(
      await screen.findByRole("button", { name: "Выпустить новую ссылку и код" }),
    ).toBeVisible();
    expect(
      screen.getByText("Будет создана новая ссылка и код; прежнее приглашение перестанет действовать"),
    ).toBeVisible();
    expect(
      screen.queryByText("После создания вы получите ссылку и шестизначный код для заёмщика."),
    ).not.toBeInTheDocument();
  });

  it("keeps rapid double clicks to one invitation request and displays that response", async () => {
    let resolveInvitation!: (value: {
      id: string;
      purpose: "agreement";
      token: string;
      shortCode: string;
      expiresAt: string;
    }) => void;
    createLoanInvitation.mockImplementation(
      () => new Promise((resolve) => {
        resolveInvitation = resolve;
      }),
    );
    renderWithQueryClient(<MasterLoanDetails />);
    const action = await screen.findByRole("button", { name: "Создать приглашение" });

    act(() => {
      action.click();
      action.click();
    });

    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(createLoanInvitation).toHaveBeenCalledTimes(1);
    await act(async () => {
      resolveInvitation({
        id: "single-invitation",
        purpose: "agreement",
        token: "single-token",
        shortCode: "739204",
        expiresAt: "2026-07-19T12:00:00.000Z",
      });
    });
    expect(await screen.findByTestId("invitation-dialog")).toHaveTextContent(
      "single-invitation 739204",
    );
  });

  it("surfaces invitation API errors through a destructive toast", async () => {
    createLoanInvitation.mockRejectedValueOnce(new Error("offline"));
    renderWithQueryClient(<MasterLoanDetails />);

    fireEvent.click(await screen.findByRole("button", { name: "Создать приглашение" }));

    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith(
        expect.objectContaining({ variant: "destructive" }),
      ),
    );
    expect(screen.queryByTestId("invitation-dialog")).not.toBeInTheDocument();
  });
});
