// @vitest-environment jsdom

import React, { useState } from "react";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { usePwaInstall } from "./use-pwa-install";

function setPlatform({
  userAgent = "Mozilla/5.0 Chrome/126",
  standalone = false,
  platform = "Linux x86_64",
  maxTouchPoints = 0,
} = {}) {
  Object.defineProperty(window.navigator, "userAgent", { configurable: true, value: userAgent });
  Object.defineProperty(window.navigator, "platform", { configurable: true, value: platform });
  Object.defineProperty(window.navigator, "maxTouchPoints", { configurable: true, value: maxTouchPoints });
  Object.defineProperty(window.navigator, "standalone", { configurable: true, value: false });
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: vi.fn().mockReturnValue({ matches: standalone, addEventListener: vi.fn(), removeEventListener: vi.fn() }),
  });
}

function Harness() {
  const controller = usePwaInstall();
  const [result, setResult] = useState("");
  return <><span>{controller.state}</span><button onClick={() => void controller.install().then(setResult)}>install</button><output>{result}</output></>;
}

function installPrompt(outcome: "accepted" | "dismissed") {
  const event = new Event("beforeinstallprompt", { cancelable: true }) as Event & {
    prompt: ReturnType<typeof vi.fn>;
    userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
  };
  event.prompt = vi.fn().mockResolvedValue(undefined);
  event.userChoice = Promise.resolve({ outcome, platform: "web" });
  return event;
}

describe("usePwaInstall", () => {
  afterEach(() => vi.restoreAllMocks());

  it("captures the browser prompt but invokes it only after a user action", async () => {
    setPlatform();
    const user = userEvent.setup();
    render(<Harness />);
    const event = installPrompt("accepted");

    act(() => window.dispatchEvent(event));
    expect(event.defaultPrevented).toBe(true);
    expect(screen.getByText("prompt")).toBeVisible();
    expect(event.prompt).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "install" }));
    expect(event.prompt).toHaveBeenCalledOnce();
    expect(screen.getByText("accepted")).toBeVisible();
  });

  it("returns dismissed without exposing a broken prompt again", async () => {
    setPlatform();
    const user = userEvent.setup();
    render(<Harness />);
    const event = installPrompt("dismissed");
    act(() => window.dispatchEvent(event));

    await user.click(screen.getByRole("button", { name: "install" }));
    expect(screen.getByText("dismissed")).toBeVisible();
    expect(screen.getByText("browser-instructions")).toBeVisible();
  });

  it("shows iOS instructions when automatic installation is unavailable", () => {
    setPlatform({ userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)" });
    render(<Harness />);
    expect(screen.getByText("ios-instructions")).toBeVisible();
  });

  it("recognizes an iPad that uses a desktop-class user agent", () => {
    setPlatform({
      userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)",
      platform: "MacIntel",
      maxTouchPoints: 5,
    });
    render(<Harness />);
    expect(screen.getByText("ios-instructions")).toBeVisible();
  });

  it.each(["prompt", "choice"] as const)(
    "falls back safely when the install %s promise rejects",
    async (failure) => {
      setPlatform();
      const user = userEvent.setup();
      render(<Harness />);
      const event = installPrompt("accepted");
      if (failure === "prompt") {
        event.prompt.mockRejectedValueOnce(new Error("prompt failed"));
      } else {
        Object.defineProperty(event, "userChoice", {
          configurable: true,
          get: () => Promise.reject(new Error("choice failed")),
        });
      }
      act(() => window.dispatchEvent(event));

      await user.click(screen.getByRole("button", { name: "install" }));
      expect(screen.getByText("unavailable")).toBeVisible();
      expect(screen.getByText("browser-instructions")).toBeVisible();
    },
  );

  it("uses generic browser instructions on other platforms without a prompt", () => {
    setPlatform();
    render(<Harness />);
    expect(screen.getByText("browser-instructions")).toBeVisible();
  });

  it("detects standalone mode and app installation completion", () => {
    setPlatform({ standalone: true });
    const { unmount } = render(<Harness />);
    expect(screen.getByText("installed")).toBeVisible();

    unmount();
    setPlatform();
    render(<Harness />);
    act(() => window.dispatchEvent(new Event("appinstalled")));
    expect(screen.getByText("installed")).toBeVisible();
  });
});
