import React from "react";
import type { LoanQuote } from "./types";
import { formatRubles } from "./types";

export function QuoteStep({ quote }: { quote: LoanQuote }) {
  const items = [
    ["Сумма", quote.amount],
    ["Регулярный платёж", quote.regularPayment],
    ["Всего к возврату", quote.totalRepayment],
    ["Переплата", quote.totalInterest],
  ] as const;

  return (
    <section className="space-y-5">
      <div>
        <h2 className="text-xl font-semibold">Итоги займа</h2>
        <p className="mt-1 text-sm text-slate-600">
          Проверьте финансовые последствия до создания приглашения.
        </p>
      </div>
      <dl className="rounded-2xl border border-slate-200 bg-white p-5">
        {items.map(([label, value]) => (
          <div
            key={label}
            className="flex items-baseline justify-between gap-4 border-b border-slate-100 py-3 last:border-0"
          >
            <dt className="text-sm text-slate-600">{label}</dt>
            <dd className="font-semibold tabular-nums">{formatRubles(value)}</dd>
          </div>
        ))}
      </dl>
      <div className="grid grid-cols-2 gap-3 text-sm">
        <div className="rounded-xl bg-slate-50 p-3">
          <p className="text-slate-500">Первый платёж</p>
          <p className="mt-1 font-semibold">{quote.firstPaymentDate}</p>
        </div>
        <div className="rounded-xl bg-slate-50 p-3">
          <p className="text-slate-500">Платежей</p>
          <p className="mt-1 font-semibold">{quote.paymentCount}</p>
        </div>
      </div>
    </section>
  );
}
