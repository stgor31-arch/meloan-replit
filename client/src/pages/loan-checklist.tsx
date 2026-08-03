import React from "react";
import { ArrowRight, Check } from "lucide-react";
import { PublicContentLayout } from "@/components/public/public-content-layout";

const CHECKLIST_ITEMS = [
  "Сумма и валюта",
  "Процентная ставка или отсутствие процентов",
  "Срок и даты платежей",
  "Способ передачи денег",
  "Способ и назначение платежей",
  "Условия досрочного погашения",
  "Последствия просрочки",
  "Порядок подтверждения оплат",
  "Документы и реквизиты сторон",
  "Порядок изменения условий",
] as const;

export default function LoanChecklistPage() {
  return (
    <PublicContentLayout
      title="Что согласовать перед частным займом"
      eyebrow="Практический чек-лист"
    >
      <p className="mt-4 text-base leading-7 text-slate-600">
        Обсудите эти пункты до передачи денег, чтобы обе стороны одинаково
        понимали договорённость.
      </p>

      <ul aria-label="Чек-лист займа" className="mt-6 space-y-2.5">
        {CHECKLIST_ITEMS.map((item) => (
          <li key={item} className="flex min-h-14 items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
              <Check className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="font-medium leading-5 text-slate-800">{item}</span>
          </li>
        ))}
      </ul>

      <p className="mt-5 rounded-2xl bg-amber-50 p-4 text-sm leading-6 text-amber-950">
        Чек-лист носит информационный характер и не заменяет юридическую
        консультацию.
      </p>

      <div className="mt-6 grid gap-3">
        <a href="/demo-loan" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-4 font-semibold text-white">
          Посмотреть пример графика
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </a>
        <a href="/" className="inline-flex min-h-12 items-center justify-center rounded-xl border border-slate-300 bg-white px-4 font-semibold text-slate-800">
          Перейти к выбору роли
        </a>
      </div>
    </PublicContentLayout>
  );
}
