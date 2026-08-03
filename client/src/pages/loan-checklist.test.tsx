// @vitest-environment jsdom

import React from "react";
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import LoanChecklistPage from "./loan-checklist";

const CHECKLIST_ITEMS = [
  "Сумма и валюта",
  "Процентная ставка или отсутствие процентов",
  "Срок и даты платежей",
  "Способ передачи денег",
  "Способ и назначение платежей",
  "Условия досрочного погашения",
  "Последствия просрочки",
  "Порядок подтверждения оплат",
  "Документы и реквизиты сторон",
  "Порядок изменения условий",
] as const;

describe("LoanChecklistPage", () => {
  it("shows all ten decisions without collecting or persisting answers", () => {
    render(<LoanChecklistPage />);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Что согласовать перед частным займом",
      }),
    ).toBeVisible();
    const checklist = screen.getByRole("list", { name: "Чек-лист займа" });
    expect(within(checklist).getAllByRole("listitem")).toHaveLength(10);
    for (const item of CHECKLIST_ITEMS) {
      expect(within(checklist).getByText(item)).toBeVisible();
    }
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });

  it("marks the checklist as informational and links to public next steps", () => {
    render(<LoanChecklistPage />);

    expect(screen.getByText(/не заменяет юридическую консультацию/i)).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Посмотреть пример графика" }),
    ).toHaveAttribute("href", "/demo-loan");
    expect(
      screen.getByRole("link", { name: "Перейти к выбору роли" }),
    ).toHaveAttribute("href", "/");
  });
});
