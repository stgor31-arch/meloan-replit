import React from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Bell, CheckCheck } from "lucide-react";
import { Link } from "wouter";
import { MobileLayout } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { getNotifications, markAllNotificationsRead, markNotificationRead } from "@/lib/api";
import { queryClient } from "@/lib/queryClient";

export default function NotificationsPage() {
  const { data: notifications = [], isLoading } = useQuery<any[]>({ queryKey: ["/api/notifications"], queryFn: getNotifications });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["/api/notifications"] });
  const markOne = useMutation({ mutationFn: markNotificationRead, onSuccess: refresh });
  const markAll = useMutation({ mutationFn: markAllNotificationsRead, onSuccess: refresh });
  return <MobileLayout title="Уведомления">
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">Важные изменения по займам и платежам</p>
        <Button variant="ghost" size="sm" onClick={() => markAll.mutate()} disabled={!notifications.some((item) => !item.readAt)}><CheckCheck className="mr-2 h-4 w-4" />Прочитать все</Button>
      </div>
      {isLoading && <p className="text-sm text-muted-foreground">Загрузка…</p>}
      {!isLoading && notifications.length === 0 && <div className="rounded-2xl border bg-white p-8 text-center"><Bell className="mx-auto mb-3 h-8 w-8 text-muted-foreground" /><p className="font-medium">Пока уведомлений нет</p><p className="mt-1 text-sm text-muted-foreground">Новые события появятся здесь.</p></div>}
      {notifications.map((item) => <Link key={item.id} href={item.actionUrl || "/notifications"} onClick={() => !item.readAt && markOne.mutate(item.id)} className={`block rounded-2xl border p-4 ${item.readAt ? "bg-white" : "border-primary/30 bg-primary/5"}`}>
        <div className="flex gap-3"><span className={`mt-2 h-2 w-2 shrink-0 rounded-full ${item.readAt ? "bg-transparent" : "bg-primary"}`} /><div><p className="font-semibold">{item.title}</p><p className="mt-1 text-sm text-muted-foreground">{item.body}</p><p className="mt-2 text-xs text-muted-foreground">{new Date(item.createdAt).toLocaleString("ru-RU")}</p></div></div>
      </Link>)}
      <Link href="/notification-settings" className="block text-center text-sm font-medium text-primary">Настроить уведомления</Link>
    </div>
  </MobileLayout>;
}
