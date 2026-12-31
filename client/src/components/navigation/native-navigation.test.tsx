// @vitest-environment jsdom
import React from "react";
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BorrowerNav } from "./borrower-nav";
import { MasterNav } from "./master-nav";

describe("Meloan native navigation", () => {
  it("marks exactly the active borrower tab and uses the floating glass surface", () => {
    render(<BorrowerNav location="/borrower/payments" />);
    const nav = screen.getByRole("navigation", { name: "Навигация заёмщика" });
    expect(nav).toHaveClass("meloan-glass-nav");
    expect(within(nav).getByRole("link", { name: "Платежи" })).toHaveAttribute("aria-current", "page");
    expect(within(nav).getByRole("link", { name: "Обзор" })).not.toHaveAttribute("aria-current");
  });
  it("keeps lender routes and marks the active tab", () => {
    render(<MasterNav location="/master/loans" />);
    const nav = screen.getByRole("navigation", { name: "Навигация кредитора" });
    expect(nav).toHaveClass("meloan-glass-nav");
    expect(within(nav).getByRole("link", { name: "Займы" })).toHaveAttribute("aria-current", "page");
    expect(within(nav).getByRole("link", { name: "Займы" })).toHaveAttribute("href", "/master/loans");
  });
});
