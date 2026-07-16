import React from "react";
import type { CreateLoanWizardData, LoanQuote } from "./types";
import { formatRubles } from "./types";

export function ReviewStep({
  data,
  quote,
  accepted,
  onAcceptedChange,
}: {
  data: CreateLoanWizardData;
  quote: LoanQuote;
  accepted: boolean;
  onAcceptedChange: (value: boolean) => void;
}) {
  return (
    <section className="space-y-5">
      <div>
        <h2 className="text-xl font-semibold">Проверка условий</h2>
        <p className="mt-1 text-sm leading-6 text-slate-600">
          Вы предлагаете {data.borrowerName} займ {formatRubles(quote.amount)} на{" "}
          {quote.termMonths} мес. под {quote.annualRatePercent}% годовых.
          Регулярный платёж — {formatRubles(quote.regularPayment)}, общая сумма
          возврата — {formatRubles(quote.totalRepayment)}.
        </p>
      </div>
      <label className="flex items-start gap-3 rounded-xl border border-slate-200 p-4 text-sm leading-6">
        <input
          type="checkbox"
          checked={accepted}
          onChange={(event) => onAcceptedChange(event.target.checked)}
          className="mt-1 h-5 w-5"
        />
        Я проверил данные сторон, ставку, переплату и график платежей.
      </label>
    </section>
  );
}
