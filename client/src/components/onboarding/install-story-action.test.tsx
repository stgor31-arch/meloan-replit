// @vitest-environment jsdom

import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { PwaInstallController } from "@/hooks/use-pwa-install";
import { InstallStoryAction } from "./install-story-action";

function controller(
  state: PwaInstallController["state"],
  install = vi.fn().mockResolvedValue("accepted"),
): PwaInstallController {
  return { state, install };
}

describe("InstallStoryAction", () => {
  it("starts the native browser prompt only after the button is pressed", async () => {
    const user = userEvent.setup();
    const install = vi.fn().mockResolvedValue("accepted");
    render(<InstallStoryAction controller={controller("prompt", install)} />);

    expect(install).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Установить Meloan" }));
    expect(install).toHaveBeenCalledOnce();
  });

  it("shows concise iPhone installation steps", () => {
    render(<InstallStoryAction controller={controller("ios-instructions")} />);
    expect(screen.getByText("Поделиться → На экран «Домой» → Добавить")).toBeVisible();
  });

  it("falls back to browser menu instructions", () => {
    render(<InstallStoryAction controller={controller("browser-instructions")} />);
    expect(screen.getByText(/меню браузера/i)).toBeVisible();
  });

  it("confirms that the application is already installed", () => {
    render(<InstallStoryAction controller={controller("installed")} />);
    expect(screen.getByText("Meloan уже установлено")).toBeVisible();
  });
});
