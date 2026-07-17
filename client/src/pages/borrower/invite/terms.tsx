import React from "react";
import { Button } from "@/components/ui/button";

export function InvitationTermsStep({
  loan,
  onContinue,
  onRequestChange,
  onReject,
}: {
  loan: any;
  onContinue(): void;
  onRequestChange(): void;
  onReject(): void;
}) {
  return (
    <section className="space-y-5">
      <div>
        <p className="text-sm font-medium text-primary">Шаг 1 из 4</p>
        <h1 className="mt-1 text-2xl font-semibold">Условия займа</h1>
        <p className="mt-2 text-sm text-slate-600">
          Проверьте сумму, ставку и срок до подтверждения.
        </p>
      </div>
      <dl className="grid grid-cols-2 gap-3 rounded-2xl bg-slate-50 p-4">
        <div><dt className="text-xs text-slate-500">Сумма</dt><dd className="font-semibold">{loan.amount.toLocaleString("ru-RU")} ₽</dd></div>
        <div><dt className="text-xs text-slate-500">Ставка</dt><dd className="font-semibold">{Number(loan.ratePercent)}% годовых</dd></div>
        <div><dt className="text-xs text-slate-500">Срок</dt><dd className="font-semibold">{loan.termMonths} мес.</dd></div>
        <div><dt className="text-xs text-slate-500">К возврату</dt><dd className="font-semibold">{loan.totalRepayment.toLocaleString("ru-RU")} ₽</dd></div>
      </dl>
      <Button className="min-h-12 w-full" onClick={onContinue}>Посмотреть график</Button>
      <div className="grid grid-cols-2 gap-3">
        <Button variant="outline" onClick={onRequestChange}>Запросить изменения</Button>
        <Button variant="ghost" className="text-red-600" onClick={onReject}>Отказаться</Button>
      </div>
    </section>
  );
}
