// @vitest-environment jsdom

import React from "react";
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import HowItWorksPage from "./how-it-works";

describe("HowItWorksPage", () => {
  it("explains the complete four-step private-loan workflow", () => {
    render(<HowItWorksPage />);

    expect(
      screen.getByRole("heading", { level: 1, name: "Как работает Meloan" }),
    ).toBeVisible();
    const steps = screen.getByRole("list", { name: "Четыре шага Meloan" });
    expect(within(steps).getAllByRole("listitem")).toHaveLength(4);
    expect(within(steps).getByText(/самостоятельно договариваются/i)).toBeVisible();
    expect(within(steps).getByText(/получает рассчитанный график/i)).toBeVisible();
    expect(within(steps).getByText(/проверяет приглашение/i)).toBeVisible();
    expect(within(steps).getByText(/одинаковый остаток и историю/i)).toBeVisible();
  });

  it("states Meloan's role and offers public next steps", () => {
    render(<HowItWorksPage />);

    expect(screen.getByText(/Meloan не выдаёт деньги/i)).toBeVisible();
    expect(screen.getByText(/не является стороной договора/i)).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Посмотреть пример графика" }),
    ).toHaveAttribute("href", "/demo-loan");
    expect(
      screen.getByRole("link", { name: "Перейти к выбору роли" }),
    ).toHaveAttribute("href", "/");
  });
});
