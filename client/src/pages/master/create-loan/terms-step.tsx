import React from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { LoanQuoteRequest, PaymentFrequency } from "./types";

const QUICK_TERMS = [1, 3, 6, 12] as const;

export function TermsStep({
  terms,
  onChange,
}: {
  terms: LoanQuoteRequest;
  onChange: (patch: Partial<LoanQuoteRequest>) => void;
}) {
  return (
    <section className="space-y-5">
      <div>
        <h2 className="text-xl font-semibold">Условия займа</h2>
        <p className="mt-1 text-sm text-slate-600">
          Укажите точные значения. Ставка всегда вводится в процентах годовых.
        </p>
      </div>
      <div className="space-y-2">
        <Label htmlFor="loan-amount">Сумма займа</Label>
        <Input
          id="loan-amount"
          type="number"
          min={1}
          step={1000}
          value={terms.amount}
          onChange={(event) => onChange({ amount: Number(event.target.value) })}
          inputMode="numeric"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="loan-term">Срок, месяцев</Label>
        <div className="grid grid-cols-4 gap-2">
          {QUICK_TERMS.map((months) => (
            <button
              key={months}
              type="button"
              onClick={() => onChange({ termMonths: months })}
              className={`min-h-11 rounded-xl border text-sm font-semibold ${
                terms.termMonths === months
                  ? "border-primary bg-blue-50 text-primary"
                  : "border-slate-200"
              }`}
            >
              {months}
            </button>
          ))}
        </div>
        <Input
          id="loan-term"
          type="number"
          min={1}
          max={360}
          value={terms.termMonths}
          onChange={(event) =>
            onChange({ termMonths: Number(event.target.value) })
          }
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="loan-rate">Ставка, % годовых</Label>
        <Input
          id="loan-rate"
          type="number"
          min={0}
          max={100}
          step={0.01}
          value={terms.annualRatePercent}
          onChange={(event) =>
            onChange({ annualRatePercent: event.target.value })
          }
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="loan-frequency">Периодичность</Label>
        <select
          id="loan-frequency"
          value={terms.frequency}
          onChange={(event) =>
            onChange({ frequency: event.target.value as PaymentFrequency })
          }
          className="h-12 w-full rounded-xl border border-input bg-white px-3"
        >
          <option value="monthly">Ежемесячно</option>
          <option value="weekly">Еженедельно</option>
          <option value="daily">Ежедневно</option>
          <option value="once">В конце срока</option>
        </select>
      </div>
      <div className="space-y-2">
        <Label htmlFor="loan-start-date">Дата выдачи</Label>
        <Input
          id="loan-start-date"
          type="date"
          value={terms.startDate}
          onChange={(event) => onChange({ startDate: event.target.value })}
        />
      </div>
    </section>
  );
}
