// @vitest-environment jsdom

import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { DemoScheduleRow, type DemoScheduleItem } from "./demo-schedule-row";

const BASE_ROW: DemoScheduleItem = {
  index: 0,
  date: "2026-07-03",
  amount: 11_002,
  principal: 9_202,
  interest: 1_800,
  remaining: 110_798,
  status: "paid",
  confirmedAt: "2026-07-03",
};

describe("DemoScheduleRow", () => {
  it("shows a confirmed payment and discloses its financial composition", async () => {
    const user = userEvent.setup();
    render(<DemoScheduleRow row={BASE_ROW} />);

    expect(screen.getByText("Оплата подтверждена")).toBeVisible();
    expect(screen.getByText("03.07.2026")).toBeVisible();
    const toggle = screen.getByRole("button", {
      name: "Показать состав платежа №1",
    });
    expect(toggle).toHaveAttribute("aria-expanded", "false");

    await user.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Основной долг: 9 202 ₽")).toBeVisible();
    expect(screen.getByText("Проценты: 1 800 ₽")).toBeVisible();
    expect(screen.getByText("Остаток: 110 798 ₽")).toBeVisible();
  });

  it("distinguishes the next payment from later neutral payments", () => {
    const { rerender } = render(
      <DemoScheduleRow
        row={{ ...BASE_ROW, index: 2, status: "expected", confirmedAt: null }}
      />,
    );
    expect(screen.getByText("Следующий платёж")).toBeVisible();

    rerender(
      <DemoScheduleRow
        row={{ ...BASE_ROW, index: 3, status: "upcoming", confirmedAt: null }}
      />,
    );
    expect(screen.getByText("Платёж ожидается")).toBeVisible();
  });
});
