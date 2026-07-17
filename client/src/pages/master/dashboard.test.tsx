// @vitest-environment jsdom

import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { LenderDashboardContent } from "./dashboard";

vi.mock("wouter", () => ({ useLocation: () => ["/master/dashboard", vi.fn()] }));

describe("lender dashboard", () => {
  it("shows required actions before secondary portfolio information", () => {
    render(<LenderDashboardContent projection={{
      requiredActions: [{ id: "a1", loanId: "loan-1", title: "Подтвердите выдачу", description: "Заёмщик принял условия", href: "/master/loan/loan-1" }],
      upcomingPayments: [],
      activeLoans: [],
      summary: { totalOutstanding: 0, activeCount: 0, overdueCount: 0 },
    }} onCreate={vi.fn()} />);

    const action = screen.getByText("Требуют внимания");
    const portfolio = screen.getByText("Портфель");
    expect(action.compareDocumentPosition(portfolio) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByText("Подбери тариф")).not.toBeInTheDocument();
    expect(screen.queryByText("terms_confirmed")).not.toBeInTheDocument();
  });

  it("offers a clear first-loan action in the empty state", () => {
    render(<LenderDashboardContent projection={{
      requiredActions: [], upcomingPayments: [], activeLoans: [],
      summary: { totalOutstanding: 0, activeCount: 0, overdueCount: 0 },
    }} onCreate={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Создать первый займ" })).toBeInTheDocument();
  });

  it("shows future plan discovery only after portfolio value", () => {
    render(<LenderDashboardContent projection={{
      requiredActions: [], upcomingPayments: [], activeLoans: [{ id: "loan-1", borrowerName: "Иван", amount: 10_000, remainingAmount: 8_000 }],
      summary: { totalOutstanding: 8_000, activeCount: 2, overdueCount: 0 },
    }} onCreate={vi.fn()} planUsage={{ activeLoans: 2, indicativeLimit: 2, enforcementEnabled: false }} />);
    const portfolio = screen.getByText("Портфель");
    const plans = screen.getByText("Вы используете Free активно");
    expect(portfolio.compareDocumentPosition(plans) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByRole("button", { name: "Все займы" })).toBeEnabled();
  });
});
