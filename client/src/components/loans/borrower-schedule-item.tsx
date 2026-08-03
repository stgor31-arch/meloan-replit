import React from "react";
import { CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";

export interface BorrowerScheduleItemData {
  id?: string;
  status: string;
  date?: string | null;
  amount: number;
  principalPart?: number | null;
  interestPart?: number | null;
  remainingAfter?: number | null;
  paidDate?: string | null;
  paidAmount?: number | null;
}

function formatDate(value?: string | null, long = false) {
  if (!value) return "Дата не указана";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Дата не указана";
  return date.toLocaleDateString("ru-RU", long
    ? { day: "numeric", month: "short", year: "numeric" }
    : undefined);
}

function formatAmount(value: number) {
  return value.toLocaleString("ru-RU").replace(/\s/g, " ");
}

export function BorrowerScheduleItem({ item, index }: { item: BorrowerScheduleItemData; index: number }) {
  const isPaid = item.status === "paid";
  const isOverdue = item.status === "overdue";
  const cardClass = isPaid
    ? "border-green-200 bg-green-50/40"
    : isOverdue
      ? "border-amber-300 bg-amber-50"
      : "border-border/50 bg-white";
  const markerClass = isPaid
    ? "bg-green-100 text-green-700"
    : isOverdue
      ? "bg-amber-200 text-amber-900"
      : "bg-gray-100 text-gray-500";

  return (
    <div
      className={cn("rounded-2xl border p-4 shadow-sm", cardClass)}
      data-testid={`schedule-item-borrower-${index}`}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-4">
          <div
            className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-bold", markerClass)}
            data-testid="schedule-status-marker"
          >
            {isPaid
              ? <CheckCircle2 className="h-5 w-5" aria-label="Оплата подтверждена" />
              : index + 1}
          </div>
          <div className="min-w-0">
            <p className="font-semibold">Платёж #{index + 1}</p>
            {isPaid ? (
              <p className="text-xs font-medium text-green-700">
                Оплата подтверждена: {formatDate(item.paidDate || item.date)}
              </p>
            ) : isOverdue ? (
              <div className="text-xs">
                <p className="font-semibold text-amber-800">Платёж просрочен</p>
                <p className="text-amber-800/80">Срок: {formatDate(item.date, true)}</p>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">{formatDate(item.date, true)}</p>
            )}
          </div>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-lg font-bold">{formatAmount(item.amount)} ₽</p>
          {isPaid && item.paidAmount != null && item.paidAmount !== item.amount ? (
            <p className="text-xs font-medium text-green-700">
              Фактически подтверждено: {formatAmount(item.paidAmount)} ₽
            </p>
          ) : null}
        </div>
      </div>
      <div className="mt-2 flex justify-between border-t border-dashed border-slate-200/80 pt-2 text-xs text-muted-foreground">
        <span>Основной долг: <span className="font-semibold text-gray-700">{formatAmount(item.principalPart || 0)} ₽</span></span>
        <span>Проценты: <span className="font-semibold text-orange-600">{formatAmount(item.interestPart || 0)} ₽</span></span>
      </div>
      {item.remainingAfter !== undefined && item.remainingAfter !== null ? (
        <div className="mt-1 text-right text-[10px] text-muted-foreground">
          Остаток: {formatAmount(item.remainingAfter)} ₽
        </div>
      ) : null}
    </div>
  );
}
