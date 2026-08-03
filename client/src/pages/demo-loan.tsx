import React from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, ArrowRight, HandCoins, WalletCards } from "lucide-react";
import { DemoScheduleRow, type DemoScheduleItem } from "@/components/demo/demo-schedule-row";
import { PublicContentLayout } from "@/components/public/public-content-layout";

interface DemoLoanResponse {
  isDemo: true;
  principal: number;
  annualRatePercent: string;
  termMonths: number;
  frequency: "monthly";
  lenderLabel: string;
  borrowerLabel: string;
  regularPayment: number;
  totalRepayment: number;
  totalInterest: number;
  schedule: DemoScheduleItem[];
}

function formatMoney(value: number) {
  return `${value.toLocaleString("ru-RU")} ₽`;
}

export default function DemoLoanPage() {
  const demoQuery = useQuery<DemoLoanResponse>({
    queryKey: ["/api/demo-loan"],
    queryFn: async () => {
      const response = await fetch("/api/demo-loan", { credentials: "omit" });
      if (!response.ok) throw new Error("demo unavailable");
      return response.json();
    },
    staleTime: 60 * 60 * 1000,
    retry: 1,
    retryDelay: 0,
  });

  if (demoQuery.isError) {
    return (
      <PublicContentLayout title="Пример графика платежей" eyebrow="Без регистрации">
        <section className="mt-6 rounded-3xl border border-amber-200 bg-amber-50 p-5">
          <AlertTriangle className="h-8 w-8 text-amber-700" aria-hidden="true" />
          <h2 className="mt-4 text-xl font-bold text-amber-950">
            Демонстрационный график временно недоступен
          </h2>
          <p className="mt-2 text-sm leading-6 text-amber-900">
            Мы не показываем приблизительные финансовые значения. Попробуйте
            вернуться позже или узнайте, как устроен сервис.
          </p>
          <div className="mt-5 grid gap-3">
            <a href="/how-it-works" className="inline-flex min-h-12 items-center justify-center rounded-xl bg-amber-900 px-4 font-semibold text-white">
              Как это работает
            </a>
            <a href="/" className="inline-flex min-h-12 items-center justify-center rounded-xl border border-amber-300 bg-white px-4 font-semibold text-amber-950">
              Вернуться на главную
            </a>
          </div>
        </section>
      </PublicContentLayout>
    );
  }

  if (!demoQuery.data) {
    return (
      <PublicContentLayout title="Пример графика платежей" eyebrow="Без регистрации">
        <p role="status" className="mt-8 text-center text-slate-500">
          Рассчитываем демонстрационный график…
        </p>
      </PublicContentLayout>
    );
  }

  const demo = demoQuery.data;

  return (
    <PublicContentLayout title="Пример графика платежей" eyebrow="Без регистрации">
      <p className="mt-4 rounded-xl bg-indigo-50 px-4 py-3 text-sm font-semibold text-indigo-900">
        Демонстрационный пример — не реальный заём
      </p>

      <section aria-label="Условия примера" className="mt-4 overflow-hidden rounded-3xl bg-gradient-to-br from-blue-700 via-indigo-700 to-violet-800 p-5 text-white shadow-lg">
        <div className="grid grid-cols-2 gap-4">
          <div><p className="text-xs text-blue-100">Сумма</p><p className="mt-1 text-xl font-bold">{formatMoney(demo.principal)}</p></div>
          <div><p className="text-xs text-blue-100">Ставка</p><p className="mt-1 text-xl font-bold">{demo.annualRatePercent}% годовых</p></div>
          <div><p className="text-xs text-blue-100">Срок</p><p className="mt-1 text-xl font-bold">{demo.termMonths} месяцев</p></div>
          <div><p className="text-xs text-blue-100">Платёж</p><p className="mt-1 text-xl font-bold">{formatMoney(demo.regularPayment)}</p></div>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-3 border-t border-white/20 pt-4 text-sm">
          <div><p className="text-blue-100">Всего процентов</p><p className="font-semibold">{formatMoney(demo.totalInterest)}</p></div>
          <div><p className="text-blue-100">Всего к возврату</p><p className="font-semibold">{formatMoney(demo.totalRepayment)}</p></div>
        </div>
      </section>

      <section aria-label="Участники примера" className="mt-4 grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4"><HandCoins className="h-5 w-5 text-primary" aria-hidden="true" /><p className="mt-2 font-semibold">{demo.lenderLabel}</p></div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4"><WalletCards className="h-5 w-5 text-primary" aria-hidden="true" /><p className="mt-2 font-semibold">{demo.borrowerLabel}</p></div>
      </section>

      <section className="mt-7">
        <h2 className="text-xl font-bold text-slate-950">График на 12 месяцев</h2>
        <p className="mt-1 text-sm text-slate-600">Откройте строку, чтобы увидеть состав платежа.</p>
        <ol aria-label="График платежей" className="mt-4 space-y-2.5">
          {demo.schedule.map((row) => <li key={row.index}><DemoScheduleRow row={row} /></li>)}
        </ol>
      </section>

      <section className="mt-7 rounded-3xl bg-slate-900 p-5 text-white">
        <h2 className="text-xl font-bold">Хотите вести свой заём?</h2>
        <p className="mt-2 text-sm leading-6 text-slate-300">Регистрация понадобится только для реальной договорённости.</p>
        <div className="mt-5 grid gap-3">
          <a href="/login" className="inline-flex min-h-12 items-center justify-between rounded-xl bg-primary px-4 font-semibold text-white">Я даю деньги<ArrowRight className="h-4 w-4" aria-hidden="true" /></a>
          <a href="/borrower/login" className="inline-flex min-h-12 items-center justify-between rounded-xl bg-white px-4 font-semibold text-slate-950">Я беру деньги<ArrowRight className="h-4 w-4" aria-hidden="true" /></a>
        </div>
      </section>
    </PublicContentLayout>
  );
}
