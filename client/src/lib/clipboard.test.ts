// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { copyText } from "./clipboard";

function setClipboard(writeText?: (value: string) => Promise<void>) {
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: writeText ? { writeText } : undefined,
  });
}

describe("copyText", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });

  afterEach(() => {
    vi.restoreAllMocks();
    setClipboard();
  });

  it("resolves only after the Clipboard API confirms the copy", async () => {
    let resolveClipboard!: () => void;
    const clipboardResult = new Promise<void>((resolve) => {
      resolveClipboard = resolve;
    });
    const writeText = vi.fn(() => clipboardResult);
    setClipboard(writeText);
    let settled = false;

    const result = copyText("https://meloan.test/invite/token").then(() => {
      settled = true;
    });

    await Promise.resolve();
    expect(writeText).toHaveBeenCalledWith("https://meloan.test/invite/token");
    expect(settled).toBe(false);

    resolveClipboard();
    await result;
    expect(settled).toBe(true);
  });

  it.each(["rejected", "missing"] as const)(
    "falls back to a temporary textarea when the Clipboard API is %s",
    async (clipboardState) => {
      const writeText = vi.fn().mockRejectedValue(new Error("blocked"));
      setClipboard(clipboardState === "rejected" ? writeText : undefined);
      const execCommand = vi.fn(() => true);
      Object.defineProperty(document, "execCommand", {
        configurable: true,
        value: execCommand,
      });

      await copyText("123456");

      expect(execCommand).toHaveBeenCalledWith("copy");
      expect(document.querySelector("textarea")).toBeNull();
    },
  );

  it("rejects when neither the Clipboard API nor the fallback reports success", async () => {
    setClipboard(vi.fn().mockRejectedValue(new Error("blocked")));
    Object.defineProperty(document, "execCommand", {
      configurable: true,
      value: vi.fn(() => false),
    });

    await expect(copyText("123456")).rejects.toThrow("Не удалось скопировать");
    expect(document.querySelector("textarea")).toBeNull();
  });

  it("restores focus after the textarea fallback is removed", async () => {
    const previouslyFocused = document.createElement("button");
    document.body.appendChild(previouslyFocused);
    previouslyFocused.focus();
    setClipboard();
    Object.defineProperty(document, "execCommand", {
      configurable: true,
      value: vi.fn(() => true),
    });

    await copyText("482731");

    expect(document.activeElement).toBe(previouslyFocused);
  });
});
