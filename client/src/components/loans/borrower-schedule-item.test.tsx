// @vitest-environment jsdom

import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BorrowerScheduleItem } from "./borrower-schedule-item";

const baseItem = {
  id: "schedule-1",
  date: "2026-08-15",
  amount: 50_000,
  principalPart: 32_296,
  interestPart: 17_704,
  remainingAfter: 1_295_506,
};

describe("BorrowerScheduleItem", () => {
  it("shows a confirmed payment with a green check and confirmation date", () => {
    render(<BorrowerScheduleItem index={0} item={{
      ...baseItem,
      status: "paid",
      paidDate: "2026-07-21",
      paidAmount: 50_000,
    }} />);

    expect(screen.getByText("Оплата подтверждена: 21.07.2026")).toBeVisible();
    expect(screen.getByTestId("schedule-status-marker")).toHaveClass("bg-green-100", "text-green-700");
    expect(screen.queryByLabelText("Оплата подтверждена")).not.toBeInTheDocument();
  });

  it("shows an overdue payment with amber styling, text, and planned date", () => {
    render(<BorrowerScheduleItem index={1} item={{ ...baseItem, status: "overdue" }} />);

    expect(screen.getByText("Платёж просрочен")).toBeVisible();
    expect(screen.getByText("Срок: 15 авг. 2026 г.")).toBeVisible();
    expect(screen.getByTestId("schedule-item-borrower-1")).toHaveClass("border-amber-300", "bg-amber-50");
    expect(screen.getByTestId("schedule-status-marker")).toHaveClass("bg-amber-200", "text-amber-900");
  });

  it("keeps an upcoming payment neutral and shows its number and date", () => {
    render(<BorrowerScheduleItem index={2} item={{ ...baseItem, status: "upcoming" }} />);

    expect(screen.getByTestId("schedule-status-marker")).toHaveTextContent("3");
    expect(screen.getByTestId("schedule-status-marker")).toHaveClass("bg-gray-100", "text-gray-500");
    expect(screen.getByText("15 авг. 2026 г.")).toBeVisible();
  });

  it("shows a different factual amount only for a confirmed payment", () => {
    render(<BorrowerScheduleItem index={0} item={{
      ...baseItem,
      status: "paid",
      paidDate: "2026-08-15",
      paidAmount: 45_000,
    }} />);

    expect(screen.getByText("Фактически подтверждено: 45 000 ₽")).toBeVisible();
  });
});
