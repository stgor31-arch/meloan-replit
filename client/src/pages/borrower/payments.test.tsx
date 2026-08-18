// @vitest-environment jsdom

import React from "react";
import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithQueryClient } from "@/test/render";
import BorrowerPayments from "./payments";
import { getLoan } from "@/lib/api";

vi.mock("@/lib/store", () => ({
  useStore: () => ({ currentBorrowerLoanId: "loan-1" }),
}));

vi.mock("@/components/layout", () => ({
  MobileLayout: ({ children }: { children: React.ReactNode }) => <main>{children}</main>,
}));

vi.mock("@/lib/api", () => ({
  getLoan: vi.fn(),
  createPaymentRequest: vi.fn(),
}));

describe("borrower payments schedule", () => {
  beforeEach(() => {
    vi.mocked(getLoan).mockReset().mockResolvedValue({
      id: "loan-1",
      schedule: [
        {
          id: "paid-1",
          date: "2025-12-15",
          amount: 50_000,
          principalPart: 40_000,
          interestPart: 10_000,
          remainingAfter: 950_000,
          status: "paid",
          paidDate: "2025-12-15",
          paidAmount: 50_000,
        },
        {
          id: "late-2",
          date: "2025-12-29",
          amount: 50_000,
          principalPart: 41_000,
          interestPart: 9_000,
          remainingAfter: 909_000,
          status: "overdue",
        },
      ],
    } as any);
  });

  it("marks confirmed payments green and overdue payments amber", async () => {
    renderWithQueryClient(<BorrowerPayments />);

    expect(await screen.findByText("Оплачено: 15.12.2025")).toBeVisible();
    const paidItem = screen.getByTestId("schedule-item-borrower-0");
    expect(paidItem).toHaveClass("border-green-200", "bg-green-50/40");
    const paidMarker = within(paidItem).getByTestId("schedule-status-marker");
    expect(paidMarker).toHaveClass("bg-green-100", "text-green-700");
    expect(paidMarker.querySelector("svg.lucide-circle-check")).toBeInTheDocument();
    expect(screen.getByText("Платёж просрочен")).toBeVisible();
    expect(screen.getByTestId("schedule-item-borrower-1")).toHaveClass("border-amber-300", "bg-amber-50");
  });
});
