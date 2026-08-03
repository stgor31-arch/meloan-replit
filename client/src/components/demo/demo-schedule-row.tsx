import React, { useId, useState } from "react";
import { CheckCircle2, ChevronDown } from "lucide-react";
import { format, parseISO } from "date-fns";
import { cn } from "@/lib/utils";

export type DemoPaymentStatus = "paid" | "expected" | "upcoming";

export interface DemoScheduleItem {
  index: number;
  date: string;
  amount: number;
  principal: number;
  interest: number;
  remaining: number;
  status: DemoPaymentStatus;
  confirmedAt: string | null;
}

function formatMoney(value: number) {
  return `${value.toLocaleString("ru-RU")} ₽`;
}

function formatDate(value: string) {
  return format(parseISO(value), "dd.MM.yyyy");
}

export function DemoScheduleRow({ row }: { row: DemoScheduleItem }) {
  const [expanded, setExpanded] = useState(false);
  const generatedId = useId();
  const detailsId = `demo-payment-${generatedId}`;
  const isPaid = row.status === "paid";
  const isExpected = row.status === "expected";
  const statusText = isPaid
    ? "Оплата подтверждена"
    : isExpected
      ? "Следующий платёж"
      : "Платёж ожидается";

  return (
    <article
      className={cn(
        "overflow-hidden rounded-2xl border bg-white shadow-sm",
        isPaid
          ? "border-emerald-200 bg-emerald-50/40"
          : isExpected
            ? "border-blue-300 bg-blue-50/50"
            : "border-slate-200",
      )}
    >
      <button
        type="button"
        className="flex min-h-16 w-full items-center justify-between gap-3 px-4 py-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
        aria-expanded={expanded}
        aria-controls={detailsId}
        aria-label={`${expanded ? "Скрыть" : "Показать"} состав платежа №${row.index + 1}`}
        onClick={() => setExpanded((value) => !value)}
      >
        <span className="flex min-w-0 items-center gap-3">
          <span
            className={cn(
              "flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold",
              isPaid
                ? "bg-emerald-100 text-emerald-700"
                : isExpected
                  ? "bg-blue-100 text-primary"
                  : "bg-slate-100 text-slate-600",
            )}
          >
            {isPaid ? (
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            ) : (
              row.index + 1
            )}
          </span>
          <span>
            <span className="block font-semibold text-slate-950">
              Платёж №{row.index + 1}
            </span>
            <span
              className={cn(
                "block text-xs font-medium",
                isPaid
                  ? "text-emerald-700"
                  : isExpected
                    ? "text-primary"
                    : "text-slate-500",
              )}
            >
              {statusText}
            </span>
            <span className="block text-xs text-slate-500">
              {formatDate(row.date)}
            </span>
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-2">
          <span className="font-bold text-slate-950">
            {formatMoney(row.amount)}
          </span>
          <ChevronDown
            className={cn("h-4 w-4 text-slate-400 transition-transform", expanded && "rotate-180")}
            aria-hidden="true"
          />
        </span>
      </button>

      {expanded ? (
        <div
          id={detailsId}
          className="grid gap-2 border-t border-dashed border-slate-200 px-4 py-3 text-sm text-slate-600"
        >
          <p>Основной долг: {formatMoney(row.principal)}</p>
          <p>Проценты: {formatMoney(row.interest)}</p>
          <p>Остаток: {formatMoney(row.remaining)}</p>
        </div>
      ) : null}
    </article>
  );
}
