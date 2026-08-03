import React from "react";
import { CheckCircle2, Download, Share } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  usePwaInstall,
  type PwaInstallController,
} from "@/hooks/use-pwa-install";

export function InstallStoryAction({
  controller,
}: {
  controller?: PwaInstallController;
}) {
  const detectedController = usePwaInstall();
  const installController = controller ?? detectedController;

  if (installController.state === "prompt") {
    return (
      <Button
        type="button"
        className="mt-5 min-h-12 w-full"
        onClick={() => void installController.install()}
      >
        <Download className="h-4 w-4" />
        Установить Meloan
      </Button>
    );
  }

  if (installController.state === "installed") {
    return (
      <p className="mt-5 flex items-center gap-2 rounded-2xl bg-emerald-50 p-4 font-medium text-emerald-800">
        <CheckCircle2 className="h-5 w-5 shrink-0" />
        Meloan уже установлено
      </p>
    );
  }

  if (installController.state === "ios-instructions") {
    return (
      <div className="mt-5 rounded-2xl bg-indigo-50 p-4 text-sm text-indigo-950">
        <p className="flex items-center gap-2 font-semibold">
          <Share className="h-4 w-4 shrink-0" />
          Установка на iPhone
        </p>
        <p className="mt-2 leading-6">Поделиться → На экран «Домой» → Добавить</p>
      </div>
    );
  }

  return (
    <p className="mt-5 rounded-2xl bg-slate-100 p-4 text-sm leading-6 text-slate-700">
      Откройте меню браузера и выберите «Установить приложение» или «Добавить на
      главный экран».
    </p>
  );
}
