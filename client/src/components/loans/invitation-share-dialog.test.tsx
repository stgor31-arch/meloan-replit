// @vitest-environment jsdom

import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { copyText } from "@/lib/clipboard";
import { InvitationShareDialog } from "./invitation-share-dialog";

const toast = vi.fn();

vi.mock("@/lib/clipboard", () => ({
  copyText: vi.fn(),
}));

vi.mock("@/hooks/use-toast", () => ({
  useToast: () => ({ toast }),
}));

const invitation = {
  id: "invitation-1",
  purpose: "agreement" as const,
  token: "deterministic-token",
  shortCode: "482731",
  expiresAt: "2026-07-19T12:00:00.000Z",
};

const loan = {
  id: "loan-1",
  borrowerName: "Иван Иванов",
  amount: 100_000,
};

describe("InvitationShareDialog", () => {
  beforeEach(() => {
    toast.mockClear();
    vi.mocked(copyText).mockReset();
    window.history.replaceState({}, "", "/master/loan/loan-1");
  });

  it("shows one invitation link, six-digit code, expiry and a safe Telegram share anchor", () => {
    render(
      <InvitationShareDialog
        invitation={invitation}
        loan={loan}
        open
        onOpenChange={vi.fn()}
      />,
    );

    const inviteUrl = `${window.location.origin}/invite/deterministic-token`;
    expect(screen.getByText(inviteUrl)).toBeVisible();
    expect(screen.getByText("482731")).toBeVisible();
    expect(screen.getByText(/19\.07\.2026/)).toBeVisible();
    expect(screen.getByRole("button", { name: "Скопировать ссылку" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Скопировать код" })).toBeVisible();

    const telegram = screen.getByRole("link", { name: /telegram/i });
    expect(telegram).toHaveAttribute("href", expect.stringMatching(/^https:\/\/t\.me\/share\/url\?/));
    expect(telegram).toHaveAttribute("target", "_blank");
    expect(telegram.getAttribute("rel")).toContain("noopener");
    const telegramUrl = new URL(telegram.getAttribute("href")!);
    expect(telegramUrl.searchParams.get("url")).toBe(inviteUrl);
    expect(telegramUrl.searchParams.get("text")).toBe(
      "Приглашение в Meloan. Откройте ссылку, чтобы продолжить.",
    );
    expect(telegram.getAttribute("href")).not.toContain(encodeURIComponent(loan.borrowerName));
    expect(telegram.getAttribute("href")).not.toContain(
      encodeURIComponent(loan.amount.toLocaleString("ru-RU")),
    );
  });

  it("shows a success toast only after copying resolves", async () => {
    let resolveCopy!: () => void;
    vi.mocked(copyText).mockImplementation(
      () => new Promise<void>((resolve) => {
        resolveCopy = resolve;
      }),
    );
    render(
      <InvitationShareDialog
        invitation={invitation}
        loan={loan}
        open
        onOpenChange={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Скопировать ссылку" }));
    expect(toast).not.toHaveBeenCalled();

    resolveCopy();
    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith(
        expect.objectContaining({ title: "Ссылка скопирована" }),
      ),
    );
  });

  it("shows a destructive toast when copying fails", async () => {
    vi.mocked(copyText).mockRejectedValue(new Error("blocked"));
    render(
      <InvitationShareDialog
        invitation={invitation}
        loan={loan}
        open
        onOpenChange={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Скопировать код" }));

    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "Не удалось скопировать",
          variant: "destructive",
        }),
      ),
    );
  });
});

it("copies the first-time link and code together when quick access is enabled",async()=>{
 vi.mocked(copyText).mockResolvedValue();
 render(<InvitationShareDialog invitation={{...invitation,rememberedDevicesEnabled:true}} loan={loan} open onOpenChange={vi.fn()}/>);
 fireEvent.click(screen.getByRole("button",{name:"Скопировать приглашение"}));
 await waitFor(()=>expect(copyText).toHaveBeenCalledWith(expect.stringContaining("Код: 482731")));
 expect(vi.mocked(copyText).mock.lastCall?.[0]).toContain("/invite/deterministic-token");
 expect(vi.mocked(copyText).mock.lastCall?.[0]).not.toContain("Иван Иванов");
});
