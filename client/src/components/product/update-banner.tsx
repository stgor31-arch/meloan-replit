import React, { useState, useSyncExternalStore } from "react";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { activateWaitingServiceWorker, getServiceWorkerUpdateSnapshot, subscribeToServiceWorkerUpdates } from "@/lib/service-worker-updates";

export function UpdateBanner() {
  const ready = useSyncExternalStore(subscribeToServiceWorkerUpdates, getServiceWorkerUpdateSnapshot, () => false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  if (!ready) return null;
  const activate = async () => {
    setPending(true);
    setError("");
    try { await activateWaitingServiceWorker(); }
    catch { setError("Не удалось сохранить черновик. Обновление не запущено — попробуйте ещё раз."); setPending(false); }
  };
  return <aside className="fixed inset-x-3 bottom-24 z-[100] mx-auto max-w-md rounded-2xl border border-blue-200 bg-white p-4 shadow-xl" role="status">
    <div className="flex items-start gap-3"><RefreshCw className={`mt-1 h-5 w-5 shrink-0 text-primary ${pending ? "animate-spin" : ""}`} /><div className="flex-1"><p className="font-semibold">Доступно обновление Meloan</p><p className="mt-1 text-sm text-muted-foreground">Текущий черновик будет сохранён перед обновлением.</p>{error && <p className="mt-2 text-sm text-destructive">{error}</p>}<Button className="mt-3 w-full" disabled={pending} onClick={() => void activate()}>{pending ? "Сохраняем черновик…" : "Сохранить и обновить"}</Button></div></div>
  </aside>;
}
