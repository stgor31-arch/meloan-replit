import React from "react";
import type { LoanQuote } from "./types";
import { formatRubles } from "./types";

export function ScheduleStep({ quote }: { quote: LoanQuote }) {
  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-xl font-semibold">График платежей</h2>
        <p className="mt-1 text-sm text-slate-600">
          Основной долг и проценты показаны для каждого платежа.
        </p>
      </div>
      <div className="overflow-x-auto rounded-2xl border border-slate-200">
        <table className="min-w-full text-left text-xs">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              <th className="px-3 py-3">Дата</th>
              <th className="px-3 py-3">Платёж</th>
              <th className="px-3 py-3">Долг</th>
              <th className="px-3 py-3">Проценты</th>
              <th className="px-3 py-3">Остаток</th>
            </tr>
          </thead>
          <tbody>
            {quote.schedule.map((row) => (
              <tr key={row.index} className="border-t border-slate-100">
                <td className="whitespace-nowrap px-3 py-3">{row.date}</td>
                <td className="whitespace-nowrap px-3 py-3">
                  {formatRubles(row.amount)}
                </td>
                <td className="whitespace-nowrap px-3 py-3">
                  {formatRubles(row.principal)}
                </td>
                <td className="whitespace-nowrap px-3 py-3">
                  {formatRubles(row.interest)}
                </td>
                <td className="whitespace-nowrap px-3 py-3">
                  {formatRubles(row.remaining)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
