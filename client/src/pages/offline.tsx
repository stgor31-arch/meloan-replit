import React from "react";
import { CloudOff } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function OfflinePage() {
  return <main className="mx-auto flex min-h-screen max-w-md items-center px-6 text-center"><section className="w-full rounded-3xl border bg-white p-8 shadow-sm"><CloudOff className="mx-auto h-12 w-12 text-primary" /><h1 className="mt-5 text-2xl font-bold">Нет подключения к интернету</h1><p className="mt-3 leading-6 text-muted-foreground">В целях безопасности Meloan не показывает сохранённые финансовые данные офлайн. Подключитесь к сети и повторите попытку.</p><Button className="mt-6 w-full" onClick={() => window.location.reload()}>Проверить подключение</Button></section></main>;
}
