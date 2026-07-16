// @vitest-environment jsdom

import React from "react";
import { screen } from "@testing-library/react";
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

  it("explains the product before asking the user to choose a role", () => {
    renderWithQueryClient(<Welcome />);

    expect(
      screen.getByRole("heading", {
        name: "Частные займы с понятными условиями и историей платежей",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("Расчёт до подтверждения")).toBeInTheDocument();
    expect(screen.getByText("Единый график для обеих сторон")).toBeInTheDocument();
    expect(
      screen.getByText("История подтверждённых платежей"),
    ).toBeInTheDocument();
  });

  it("offers explicit lender and borrower paths", () => {
    renderWithQueryClient(<Welcome />);

    expect(
      screen.getByRole("button", { name: /я даю деньги/i }),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: /я беру деньги/i }),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: /как работает meloan/i }),
    ).toBeVisible();
  });

  it("does not render social-story counters or an early tariff upsell", () => {
    renderWithQueryClient(<Welcome />);

    expect(screen.queryByText("Подбери тариф")).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/лайк/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/комментар/i)).not.toBeInTheDocument();
  });
});
