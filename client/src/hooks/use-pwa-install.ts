import { useCallback, useEffect, useRef, useState } from "react";

export type PwaInstallState =
  | "prompt"
  | "ios-instructions"
  | "browser-instructions"
  | "installed";

export interface PwaInstallController {
  state: PwaInstallState;
  install(): Promise<"accepted" | "dismissed" | "unavailable">;
}

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

type StandaloneNavigator = Navigator & { standalone?: boolean };

function isInstalled() {
  return (
    window.matchMedia?.("(display-mode: standalone)").matches === true ||
    (window.navigator as StandaloneNavigator).standalone === true
  );
}

function isIos() {
  return (
    /iPad|iPhone|iPod/.test(window.navigator.userAgent) ||
    (window.navigator.platform === "MacIntel" &&
      window.navigator.maxTouchPoints > 1)
  );
}

function fallbackState(): PwaInstallState {
  if (isInstalled()) return "installed";
  return isIos() ? "ios-instructions" : "browser-instructions";
}

export function usePwaInstall(): PwaInstallController {
  const promptRef = useRef<BeforeInstallPromptEvent | null>(null);
  const [state, setState] = useState<PwaInstallState>(fallbackState);

  useEffect(() => {
    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      promptRef.current = event as BeforeInstallPromptEvent;
      setState("prompt");
    };

    const handleInstalled = () => {
      promptRef.current = null;
      setState("installed");
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, []);

  const install = useCallback(async () => {
    const event = promptRef.current;
    if (!event) return "unavailable" as const;

    promptRef.current = null;
    try {
      await event.prompt();
      const { outcome } = await event.userChoice;
      setState(outcome === "accepted" ? "installed" : fallbackState());
      return outcome;
    } catch {
      setState(fallbackState());
      return "unavailable" as const;
    }
  }, []);

  return { state, install };
}
