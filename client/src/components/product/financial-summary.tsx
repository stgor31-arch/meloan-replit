import React from "react";

export interface FinancialSummaryItem {
  label: string;
  amountMinor: number;
}

function formatMinorRubles(amountMinor: number): string {
  const rubles = Math.round(amountMinor / 100);
  return `${rubles.toLocaleString("ru-RU").replace(/[\u00a0\u202f]/g, " ")} ₽`;
}

export function FinancialSummary({
  title,
  items,
}: {
  title: string;
  items: FinancialSummaryItem[];
}) {
  return (
    <section
      aria-label={title}
      className="rounded-2xl border border-slate-200 bg-white p-5"
    >
      <h2 className="text-lg font-semibold text-slate-950">{title}</h2>
      <dl className="mt-4 grid gap-3">
        {items.map((item) => (
          <div
            key={item.label}
            className="flex items-baseline justify-between gap-4"
          >
            <dt className="text-sm text-slate-600">{item.label}</dt>
            <dd className="text-base font-semibold tabular-nums text-slate-950">
              {formatMinorRubles(item.amountMinor)}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
