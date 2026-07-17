// @vitest-environment jsdom

import React from "react";
import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { renderWithQueryClient } from "@/test/render";
import NotificationsPage from "./notifications";

vi.mock("@/components/layout", () => ({ MobileLayout: ({ children }: any) => <main>{children}</main> }));
vi.mock("wouter", () => ({ Link: ({ children, ...props }: any) => <a {...props}>{children}</a> }));
vi.mock("@/lib/api", () => ({
  getNotifications: vi.fn().mockResolvedValue([{ id: "n-1", title: "Платёж подтверждён", body: "Кредитор подтвердил платёж 5 000 ₽", actionUrl: "/borrower/overview", createdAt: "2026-07-17T08:00:00Z", readAt: null }]),
  markNotificationRead: vi.fn(),
  markAllNotificationsRead: vi.fn(),
}));

describe("NotificationsPage", () => {
  it("shows in-app notification details and settings access", async () => {
    renderWithQueryClient(<NotificationsPage />);
    expect(await screen.findByText("Платёж подтверждён")).toBeVisible();
    expect(screen.getByText("Кредитор подтвердил платёж 5 000 ₽")).toBeVisible();
    expect(screen.getByRole("link", { name: "Настроить уведомления" })).toHaveAttribute("href", "/notification-settings");
  });
});
