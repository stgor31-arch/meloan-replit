// @vitest-environment jsdom

import React from "react";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithQueryClient } from "@/test/render";
import Welcome from "./welcome";

const setLocation = vi.fn();

vi.mock("wouter", async () => {
  const actual = await vi.importActual<typeof import("wouter")>("wouter");
  return {
    ...actual,
    useLocation: () => ["/", setLocation] as const,
  };
});

vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({
    user: null,
    isLoading: false,
    isAuthenticated: false,
  }),
}));

describe("Welcome", () => {
  beforeEach(() => {
    setLocation.mockClear();
  });

  it("presents the cold-traffic promise and demo CTA in the app-like banner", () => {
    renderWithQueryClient(<Welcome />);

    const hero = screen.getByRole("region", { name: "О Meloan" });
    expect(hero).toHaveClass("rounded-3xl", "meloan-hero");
    expect(screen.getByTestId("meloan-brand-canvas")).toHaveAttribute("aria-hidden", "true");
    expect(
      within(hero).getByRole("heading", {
        name: "Учёт частного займа без таблиц и споров",
      }),
    ).toBeInTheDocument();
    expect(
      within(hero).getByText(
        "Meloan не выдаёт займы и не подбирает участников. Сервис помогает зафиксировать условия и вести общий график.",
      ),
    ).toBeInTheDocument();
    expect(
      within(hero).getByRole("link", { name: "Посмотреть пример графика" }),
    ).toHaveAttribute("href", "/demo-loan");
    expect(
      within(hero).getByRole("link", { name: "Посмотреть пример графика" }),
    ).toHaveClass("min-h-12");
  });

  it("makes the Meloan identity one and a half times larger", () => {
    renderWithQueryClient(<Welcome />);

    expect(screen.getByAltText("Meloan")).toHaveClass("h-[54px]", "w-[54px]");
    expect(screen.getByText("Meloan", { selector: "p" })).toHaveClass("text-[30px]");
  });

  it.each([320, 375, 430])(
    "keeps responsive heading rules for a %ipx viewport",
    (width) => {
      Object.defineProperty(window, "innerWidth", {
        configurable: true,
        value: width,
      });
      const { container } = renderWithQueryClient(<Welcome />);

      expect(screen.getByRole("region", { name: "О Meloan" })).toHaveClass(
        "rounded-3xl",
      );
      expect(
        screen.getByRole("region", { name: "Обзор Meloan" }),
      ).toHaveClass("mt-4");
      expect(container.querySelector("main")).toHaveClass("pb-52");
    },
  );

  it("keeps explicit lender and borrower routes in a first-viewport CTA panel", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(<Welcome />);

    const rolePanel = screen.getByRole("region", { name: "Выберите роль" });
    const lender = screen.getByRole("button", { name: /я даю деньги/i });
    const borrower = screen.getByRole("button", { name: /я беру деньги/i });

    expect(rolePanel).toHaveClass("fixed", "bottom-0");
    expect(
      within(rolePanel).getByText(
        "Регистрация понадобится только при создании или подключении к реальному займу",
      ),
    ).toBeInTheDocument();
    expect(lender).toBeVisible();
    expect(borrower).toBeVisible();
    expect(lender).toHaveClass(
      "active:translate-y-px",
      "active:bg-blue-800",
      "active:opacity-95",
    );
    expect(borrower).toHaveClass(
      "active:translate-y-px",
      "active:bg-slate-100",
      "active:opacity-90",
    );

    await user.click(lender);
    expect(setLocation).toHaveBeenLastCalledWith("/login");

    await user.click(borrower);
    expect(setLocation).toHaveBeenLastCalledWith("/borrower/login");
  });

  it("removes the old stacked feature sections and social-story counters", () => {
    renderWithQueryClient(<Welcome />);

    expect(screen.queryByText("Расчёт до подтверждения")).not.toBeInTheDocument();
    expect(
      screen.queryByText("Единый график для обеих сторон"),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText("История подтверждённых платежей"),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /^Как работает Meloan$/i }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText("Подбери тариф")).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/лайк/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/комментар/i)).not.toBeInTheDocument();
  });
});
