import React from "react";
import type { LoanStatus } from "@shared/loan-status";
import { getLoanStatusPresentation } from "@/lib/loan-status";
import { cn } from "@/lib/utils";

const TONE_CLASSES = {
  neutral: "bg-slate-100 text-slate-700",
  info: "bg-blue-50 text-blue-700",
  success: "bg-emerald-50 text-emerald-700",
  warning: "bg-amber-50 text-amber-800",
  danger: "bg-red-50 text-red-700",
} as const;

export function StatusBadge({ status }: { status: LoanStatus }) {
  const presentation = getLoanStatusPresentation(status);

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold",
        TONE_CLASSES[presentation.tone],
      )}
      data-tone={presentation.tone}
    >
      {presentation.label}
    </span>
  );
}
