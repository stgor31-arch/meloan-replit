// @vitest-environment jsdom

import React from "react";
import fs from "node:fs";
import path from "node:path";
import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderWithQueryClient } from "@/test/render";
import DemoLoanPage from "./demo-loan";

const schedule = Array.from({ length: 12 }, (_, index) => ({
  index,
  date: `2026-${String(index + 1).padStart(2, "0")}-03`,
  amount: index === 11 ? 10_995 : 11_002,
  principal: index === 0 ? 9_202 : 10_000,
  interest: index === 0 ? 1_800 : 1_002,
  remaining: index === 11 ? 0 : 110_798 - index * 10_000,
  status: index < 2 ? "paid" : index === 2 ? "expected" : "upcoming",
  confirmedAt: index < 2 ? `2026-0${index + 1}-03` : null,
}));

const demoResponse = {
  isDemo: true,
  principal: 120_000,
  annualRatePercent: "18",
  termMonths: 12,
  frequency: "monthly",
  lenderLabel: "Займодавец",
  borrowerLabel: "Заёмщик",
  regularPayment: 11_002,
  totalRepayment: 132_017,
  totalInterest: 12_017,
  schedule,
};

describe("DemoLoanPage", () => {
  afterEach(() => vi.restoreAllMocks());

  it("renders the fixed anonymous schedule through one read-only request", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify(demoResponse), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    renderWithQueryClient(<DemoLoanPage />);

    expect(
      await screen.findByRole("heading", { name: "Пример графика платежей" }),
    ).toBeVisible();
    expect(
      await screen.findByText("Демонстрационный пример — не реальный заём"),
    ).toBeVisible();
    expect(screen.getByText("120 000 ₽")).toBeVisible();
    expect(screen.getByText("18% годовых")).toBeVisible();
    expect(screen.getByText("12 месяцев")).toBeVisible();
    expect(screen.getByText("Займодавец")).toBeVisible();
    expect(screen.getByText("Заёмщик")).toBeVisible();
    const paymentList = screen.getByRole("list", { name: "График платежей" });
    expect(within(paymentList).getAllByRole("listitem")).toHaveLength(12);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(fetchSpy).toHaveBeenCalledWith("/api/demo-loan", {
      credentials: "omit",
    });
    expect(
      fetchSpy.mock.calls.every(([, init]) => !init?.method || init.method === "GET"),
    ).toBe(true);
    expect(screen.getByRole("link", { name: "Я даю деньги" })).toHaveAttribute("href", "/login");
    expect(screen.getByRole("link", { name: "Я беру деньги" })).toHaveAttribute("href", "/borrower/login");
  });

  it("fails closed without inventing financial values", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response("unavailable", { status: 503 }),
    );
    renderWithQueryClient(<DemoLoanPage />);

    expect(
      await screen.findByRole("heading", {
        name: "Демонстрационный график временно недоступен",
      }),
    ).toBeVisible();
    expect(screen.queryByText("120 000 ₽")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Как это работает" })).toHaveAttribute("href", "/how-it-works");
    expect(screen.getByRole("link", { name: "Вернуться на главную" })).toHaveAttribute("href", "/");
    await waitFor(() => expect(globalThis.fetch).toHaveBeenCalled());
  });

  it("ships the anonymous publication preview", () => {
    const preview = path.resolve(
      process.cwd(),
      "client/public/demo-schedule-preview.png",
    );

    expect(fs.existsSync(preview)).toBe(true);
    expect(fs.statSync(preview).size).toBeGreaterThan(10_000);
  });
});
