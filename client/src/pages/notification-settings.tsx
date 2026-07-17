import React, { useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { MobileLayout } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { getNotificationSettings, updateNotificationSettings, type NotificationSettings } from "@/lib/api";
import { subscribePush, unsubscribePush, isPushSupported } from "@/lib/pushNotifications";
import { useStore } from "@/lib/store";
import { useToast } from "@/hooks/use-toast";

const rows: Array<[keyof NotificationSettings, string, string]> = [
  ["paymentEvents", "Платежи", "Новые, подтверждённые и отклонённые платежи"],
  ["loanEvents", "Изменения займа", "Подтверждение условий, выдача и закрытие"],
  ["reminders", "Напоминания", "Предстоящие платежи и необходимые действия"],
];
export default function NotificationSettingsPage() {
  const { data } = useQuery({ queryKey: ["/api/notification-settings"], queryFn: getNotificationSettings });
  const [settings, setSettings] = useState<NotificationSettings | null>(null);
  const { currentUserType, borrowerPhone } = useStore();
  const { toast } = useToast();
  useEffect(() => { if (data) setSettings(data); }, [data]);
  const save = useMutation({ mutationFn: async () => {
    if (!settings) return;
    if (settings.pushEnabled) {
      const subscribed = await subscribePush(currentUserType === "borrower" ? "borrower" : "lender", borrowerPhone ?? undefined);
      if (!subscribed) throw new Error("push denied");
    } else if (isPushSupported()) await unsubscribePush();
    return updateNotificationSettings(settings);
  }, onSuccess: () => toast({ title: "Настройки сохранены" }), onError: () => toast({ title: "Не удалось включить push", description: "Проверьте разрешение браузера. Внутренние уведомления продолжат работать.", variant: "destructive" }) });
  if (!settings) return <MobileLayout title="Настройки уведомлений"><p className="text-sm text-muted-foreground">Загрузка…</p></MobileLayout>;
  return <MobileLayout title="Настройки уведомлений"><div className="space-y-4">
    <div className="rounded-2xl border bg-white p-4"><div className="flex items-center justify-between"><div><p className="font-semibold">Push-уведомления</p><p className="text-sm text-muted-foreground">На экране блокировки показывается только нейтральный текст</p></div><Switch checked={settings.pushEnabled} disabled={!isPushSupported()} onCheckedChange={(value) => setSettings({ ...settings, pushEnabled: value })} /></div></div>
    <div className="rounded-2xl border bg-white divide-y">{rows.map(([key, title, description]) => <div className="flex items-center justify-between gap-4 p-4" key={key}><div><p className="font-medium">{title}</p><p className="text-sm text-muted-foreground">{description}</p></div><Switch checked={settings[key]} onCheckedChange={(value) => setSettings({ ...settings, [key]: value })} /></div>)}</div>
    <p className="text-xs text-muted-foreground">Уведомления внутри приложения сохраняются, даже если push не доставлен.</p>
    <Button className="w-full" onClick={() => save.mutate()} disabled={save.isPending}>Сохранить</Button>
  </div></MobileLayout>;
}
