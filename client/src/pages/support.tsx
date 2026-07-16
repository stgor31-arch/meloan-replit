import React from "react";
import { CircleHelp, MessageCircle } from "lucide-react";
import { MobileLayout } from "@/components/layout";
import { Button } from "@/components/ui/button";

export default function SupportPage() {
  const openTelegram = () => {
    window.location.href = "tg://resolve?domain=Meloan_support_bot";
    window.setTimeout(() => {
      window.location.href = "https://t.me/Meloan_support_bot";
    }, 700);
  };

  return (
    <MobileLayout title="Поддержка Meloan" showBack>
      <div className="space-y-6">
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <CircleHelp className="h-7 w-7 text-primary" />
          <h2 className="mt-4 text-xl font-semibold text-slate-950">
            Чем мы можем помочь?
          </h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            Опишите проблему и укажите, на каком шаге она возникла. Не
            отправляйте паспортные данные, пароли и полные банковские реквизиты
            в сообщении поддержки.
          </p>
          <Button className="mt-5 min-h-11 gap-2" onClick={openTelegram}>
            <MessageCircle className="h-5 w-5" />
            Написать в поддержку
          </Button>
        </section>

        <section className="rounded-2xl bg-slate-50 p-5">
          <h2 className="text-base font-semibold text-slate-950">
            Перед обращением
          </h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6 text-slate-600">
            <li>Проверьте интернет-соединение и обновите страницу.</li>
            <li>Укажите роль: кредитор или заёмщик.</li>
            <li>Не публикуйте чувствительные персональные данные.</li>
          </ul>
        </section>
      </div>
    </MobileLayout>
  );
}
