import React from "react";
import {
  ArrowRight,
  CalendarDays,
  Handshake,
  History,
  ListChecks,
} from "lucide-react";
import { PublicContentLayout } from "@/components/public/public-content-layout";

const STEPS = [
  {
    title: "Согласуйте условия",
    description:
      "Стороны самостоятельно договариваются о сумме, ставке, сроке и порядке расчётов.",
    icon: Handshake,
  },
  {
    title: "Получите график",
    description:
      "Займодавец фиксирует условия и получает рассчитанный график платежей.",
    icon: CalendarDays,
  },
  {
    title: "Подтвердите договорённость",
    description:
      "Заёмщик проверяет приглашение и подтверждает согласованные условия.",
    icon: ListChecks,
  },
  {
    title: "Ведите общую историю",
    description:
      "Стороны отмечают и подтверждают платежи, видят одинаковый остаток и историю.",
    icon: History,
  },
] as const;

export default function HowItWorksPage() {
  return (
    <PublicContentLayout title="Как работает Meloan" eyebrow="Четыре шага">
      <p className="mt-4 text-base leading-7 text-slate-600">
        От самостоятельной договорённости до одинакового графика и истории у
        обеих сторон.
      </p>

      <ol aria-label="Четыре шага Meloan" className="mt-6 space-y-3">
        {STEPS.map((step, index) => {
          const Icon = step.icon;
          return (
            <li key={step.title} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 font-bold text-primary">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                  <span className="sr-only">Шаг {index + 1}</span>
                </span>
                <div>
                  <h2 className="font-bold text-slate-950">
                    {index + 1}. {step.title}
                  </h2>
                  <p className="mt-1 text-sm leading-6 text-slate-600">
                    {step.description}
                  </p>
                </div>
              </div>
            </li>
          );
        })}
      </ol>

      <aside className="mt-6 rounded-2xl bg-slate-900 p-5 text-white">
        <h2 className="font-bold">Роль сервиса</h2>
        <p className="mt-2 text-sm leading-6 text-slate-200">
          Meloan не выдаёт деньги, не ищет займодавца или заёмщика и не
          является стороной договора.
        </p>
      </aside>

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
