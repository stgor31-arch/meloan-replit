// @vitest-environment jsdom

import React from "react";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithQueryClient } from "@/test/render";
import PlansPage from "./plans";

vi.mock("@/components/layout", () => ({ MobileLayout: ({ children }: any) => <main>{children}</main> }));
const { recordPlanInterest, getPlans } = vi.hoisted(() => ({ recordPlanInterest: vi.fn(), getPlans: vi.fn() }));
vi.mock("@/lib/api", () => ({
  getPlans,
  getPlanUsage: vi.fn().mockResolvedValue({ currentPlan: "free", activeLoans: 4, indicativeLimit: 2, enforcementEnabled: false }),
  recordPlanInterest,
}));

describe("PlansPage", () => {
  beforeEach(() => {
    recordPlanInterest.mockReset().mockResolvedValue({ recorded: true, currentPlan: "free", planChanged: false });
    getPlans.mockReset().mockResolvedValue([
      { code: "free", name: "Free", availability: "available", checkoutEnabled: false, features: ["Базовый расчёт", "График платежей"] },
      { code: "expert", name: "Expert", availability: "coming_soon", checkoutEnabled: false, features: ["Расширенные документы"] },
      { code: "pro", name: "PRO", availability: "coming_soon", checkoutEnabled: false, features: ["Аналитика"] },
    ]);
  });
  it("shows paid plans as coming soon without a payment action", async () => {
    renderWithQueryClient(<PlansPage />);
    expect(await screen.findAllByText("Платные тарифы скоро")).toHaveLength(2);
    expect(screen.queryByRole("button", { name: /оплатить|купить|перейти на тариф/i })).not.toBeInTheDocument();
    expect(screen.getByText(/функции остаются доступны/i)).toBeVisible();
  });

  it("records launch interest without presenting a plan change", async () => {
    renderWithQueryClient(<PlansPage />);
    const buttons = await screen.findAllByRole("button", { name: "Сообщить о запуске" });
    fireEvent.click(buttons[0]);
    await waitFor(() => expect(recordPlanInterest.mock.calls[0]?.[0]).toBe("expert"));
    expect(screen.queryByText(/тариф подключён/i)).not.toBeInTheDocument();
  });

  it("offers recovery when the server catalog is unavailable", async () => {
    getPlans.mockRejectedValueOnce(new Error("offline"));
    renderWithQueryClient(<PlansPage />);
    expect(await screen.findByText("Не удалось загрузить тарифы")).toBeVisible();
    expect(screen.getByRole("button", { name: "Повторить" })).toBeEnabled();
  });
});
