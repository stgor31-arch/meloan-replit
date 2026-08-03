import type { Express } from "express";
import { buildLoanQuote } from "../domain/loan-calculator";

const MOSCOW_CALENDAR_FORMATTER = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Moscow",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function demoStartDate(referenceDate: Date): string {
  const calendarParts = Object.fromEntries(
    MOSCOW_CALENDAR_FORMATTER.formatToParts(referenceDate)
      .filter((part) => part.type !== "literal")
      .map((part) => [part.type, Number(part.value)]),
  ) as Record<"year" | "month" | "day", number>;
  const shiftedMonthIndex =
    calendarParts.year * 12 + calendarParts.month - 1 - 2;
  const year = Math.floor(shiftedMonthIndex / 12);
  const monthIndex = ((shiftedMonthIndex % 12) + 12) % 12;
  const month = monthIndex + 1;
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const day = Math.min(calendarParts.day, lastDay);

  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export type DemoPaymentStatus = "paid" | "expected" | "upcoming";

export interface DemoLoanResponse {
  isDemo: true;
  principal: number;
  annualRatePercent: "18";
  termMonths: 12;
  frequency: "monthly";
  lenderLabel: "Займодавец";
  borrowerLabel: "Заёмщик";
  regularPayment: number;
  totalRepayment: number;
  totalInterest: number;
  schedule: Array<{
    index: number;
    date: string;
    amount: number;
    principal: number;
    interest: number;
    remaining: number;
    status: DemoPaymentStatus;
    confirmedAt: string | null;
  }>;
}

export function buildDemoLoan(referenceDate = new Date()): DemoLoanResponse {
  const quote = buildLoanQuote({
    principalMinor: 120_000,
    annualRatePercent: "18",
    termMonths: 12,
    frequency: "monthly",
    startDate: demoStartDate(referenceDate),
  });

  return {
    isDemo: true,
    principal: 120_000,
    annualRatePercent: "18",
    termMonths: 12,
    frequency: "monthly",
    lenderLabel: "Займодавец",
    borrowerLabel: "Заёмщик",
    regularPayment: quote.regularPaymentMinor,
    totalRepayment: quote.totalRepaymentMinor,
    totalInterest: quote.totalInterestMinor,
    schedule: quote.schedule.map((row) => ({
      index: row.index,
      date: row.date,
      amount: row.amountMinor,
      principal: row.principalMinor,
      interest: row.interestMinor,
      remaining: row.remainingMinor,
      status: row.index < 2
        ? "paid"
        : row.index === 2
          ? "expected"
          : "upcoming",
      confirmedAt: row.index < 2 ? row.date : null,
    })),
  };
}

export function registerDemoLoanRoutes(
  app: Express,
  now = () => new Date(),
): void {
  app.get("/api/demo-loan", (_req, res) => {
    try {
      res.json(buildDemoLoan(now()));
    } catch {
      res.status(503).json({
        message: "Демонстрационный график временно недоступен",
      });
    }
  });
}
