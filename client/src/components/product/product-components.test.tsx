// @vitest-environment jsdom

import React from "react";
import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { renderWithQueryClient } from "@/test/render";
import { StatusBadge } from "./status-badge";
import { FinancialSummary } from "./financial-summary";
import { ActionCard } from "./action-card";
import { LegalConsent } from "./legal-consent";

describe("product components", () => {
  it("renders a loan status with localized text and an accessible tone", () => {
    renderWithQueryClient(<StatusBadge status="overdue" />);

    expect(screen.getByText("Есть просрочка")).toBeInTheDocument();
    expect(screen.getByText("Есть просрочка")).toHaveAttribute(
      "data-tone",
      "danger",
    );
  });

  it("formats financial values from integer minor units", () => {
    renderWithQueryClient(
      <FinancialSummary
        title="Итоги займа"
        items={[
          { label: "Сумма", amountMinor: 10_000_000 },
          { label: "Переплата", amountMinor: 1_115_600 },
        ]}
      />,
    );

    expect(screen.getByText("100 000 ₽")).toBeInTheDocument();
    expect(screen.getByText("11 156 ₽")).toBeInTheDocument();
  });

  it("exposes one explicit primary action", () => {
    const onAction = vi.fn();
    renderWithQueryClient(
      <ActionCard
        title="Заполните профиль"
        description="Данные попадут в документы займа"
        actionLabel="Заполнить профиль"
        onAction={onAction}
      />,
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Заполнить профиль" }),
    );
    expect(onAction).toHaveBeenCalledOnce();
  });

  it("links a consent checkbox to the referenced document", () => {
    const onCheckedChange = vi.fn();
    renderWithQueryClient(
      <LegalConsent
        id="privacy-consent"
        checked={false}
        onCheckedChange={onCheckedChange}
        label="Согласен на обработку персональных данных"
        documentHref="/legal/privacy"
        documentLabel="Политика обработки данных"
      />,
    );

    expect(
      screen.getByRole("link", { name: "Политика обработки данных" }),
    ).toHaveAttribute("href", "/legal/privacy");

    fireEvent.click(
      screen.getByRole("checkbox", {
        name: /согласен на обработку персональных данных/i,
      }),
    );
    expect(onCheckedChange).toHaveBeenCalledWith(true);
  });
});
