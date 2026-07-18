// @vitest-environment jsdom

import React from "react";
import { screen } from "@testing-library/react";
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

  it("explains the service role before asking the user to choose a role", () => {
    renderWithQueryClient(<Welcome />);

    expect(
      screen.getByRole("heading", {
        name: "Оформляйте договорённости и ведите частные займы в одном месте",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Meloan помогает оформить условия, вести график и сохранять историю. Мы не выдаём деньги и не являемся кредитором.",
      ),
    ).toBeInTheDocument();
  });

  it.each([320, 375, 430])(
    "keeps responsive heading rules for a %ipx viewport",
    (width) => {
      Object.defineProperty(window, "innerWidth", {
        configurable: true,
        value: width,
      });
      const { container } = renderWithQueryClient(<Welcome />);

      expect(
        screen.getByRole("heading", {
          name: "Оформляйте договорённости и ведите частные займы в одном месте",
        }),
      ).toHaveClass(
        "text-[1.125rem]",
        "min-[375px]:text-[1.25rem]",
        "min-[430px]:text-[1.375rem]",
        "leading-[1.05]",
        "tracking-[-0.025em]",
      );
      expect(
        screen.getByRole("region", { name: "Обзор Meloan" }),
      ).toHaveClass("mt-4");
      expect(container.querySelector("main")).toHaveClass("pb-44");
    },
  );

  it("keeps explicit lender and borrower routes in a first-viewport CTA panel", async () => {
    const user = userEvent.setup();
    renderWithQueryClient(<Welcome />);

    const rolePanel = screen.getByRole("region", { name: "Выберите роль" });
    const lender = screen.getByRole("button", { name: /я даю деньги/i });
    const borrower = screen.getByRole("button", { name: /я беру деньги/i });

    expect(rolePanel).toHaveClass("fixed", "bottom-0");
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
