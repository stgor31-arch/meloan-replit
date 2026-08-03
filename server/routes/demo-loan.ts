import type { Express } from "express";
import { format, subMonths } from "date-fns";
import { buildLoanQuote } from "../domain/loan-calculator";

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
    startDate: format(subMonths(referenceDate, 2), "yyyy-MM-dd"),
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
