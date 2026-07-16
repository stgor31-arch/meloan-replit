// @vitest-environment jsdom

import React from "react";
import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { renderWithQueryClient } from "@/test/render";
import { CreateLoanWizard } from "./index";

const quote = {
  amount: 100_000,
  annualRatePercent: "20",
  termMonths: 12,
  frequency: "monthly" as const,
  regularPayment: 9_263,
  paymentCount: 12,
  totalRepayment: 111_156,
  totalInterest: 11_156,
  firstPaymentDate: "2026-08-16",
  lastPaymentDate: "2027-07-16",
  schedule: [
    {
      index: 0,
      date: "2026-08-16",
      amount: 9_263,
      principal: 7_596,
      interest: 1_667,
      remaining: 92_404,
    },
  ],
};

describe("CreateLoanWizard", () => {
  it("uses exact manual inputs and displays the quote before creation", async () => {
    const requestQuote = vi.fn().mockResolvedValue(quote);
    const createLoan = vi.fn();

    renderWithQueryClient(
      <CreateLoanWizard
        lenderProfileId="profile-1"
        requestQuote={requestQuote}
        createLoan={createLoan}
        createInvitation={vi.fn()}
      />,
    );

    fireEvent.change(screen.getByLabelText("ФИО заёмщика"), {
      target: { value: "Петров Пётр Петрович" },
    });
    fireEvent.change(screen.getByLabelText("Телефон заёмщика"), {
      target: { value: "+79990000000" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Продолжить" }));

    fireEvent.change(screen.getByLabelText("Сумма займа"), {
      target: { value: "100000" },
    });
    fireEvent.change(screen.getByLabelText("Ставка, % годовых"), {
      target: { value: "20" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Рассчитать займ" }));

    expect(
      await screen.findByRole("heading", { name: "Итоги займа" }),
    ).toBeInTheDocument();
    expect(screen.getByText("9 263 ₽")).toBeInTheDocument();
    expect(screen.getByText("111 156 ₽")).toBeInTheDocument();
    expect(screen.getByText("11 156 ₽")).toBeInTheDocument();
    expect(requestQuote).toHaveBeenCalledWith(
      expect.objectContaining({
        amount: 100_000,
        annualRatePercent: "20",
      }),
    );
    expect(createLoan).not.toHaveBeenCalled();
  });
});
