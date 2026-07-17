import React from "react";
import { Button } from "@/components/ui/button";

export function InvitationScheduleStep({
  schedule,
  onBack,
  onContinue,
}: {
  schedule: any[];
  onBack(): void;
  onContinue(): void;
}) {
  return (
    <section className="space-y-5">
      <div><p className="text-sm font-medium text-primary">Шаг 2 из 4</p><h1 className="mt-1 text-2xl font-semibold">График платежей</h1></div>
      <div className="max-h-[50vh] space-y-2 overflow-y-auto">
        {schedule.map((item, index) => (
          <div key={item.id ?? index} className="flex justify-between rounded-xl border p-3 text-sm">
            <span>{index + 1}. {new Date(item.date).toLocaleDateString("ru-RU")}</span>
            <strong>{item.amount.toLocaleString("ru-RU")} ₽</strong>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3"><Button variant="outline" onClick={onBack}>Назад</Button><Button onClick={onContinue}>К документам</Button></div>
    </section>
  );
}
