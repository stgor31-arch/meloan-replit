import type { Express } from "express";
import { z } from "zod";
import { buildLoanQuote } from "../domain/loan-calculator";

const loanQuoteBodySchema = z.object({
  amount: z.number().int().positive().max(1_000_000_000),
  termMonths: z.number().int().positive().max(360),
  annualRatePercent: z.string().regex(/^\d+(?:\.\d{1,4})?$/),
  frequency: z.enum(["once", "monthly", "weekly", "daily"]),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  firstPaymentDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
});

export function registerLoanQuoteRoutes(app: Express): void {
  app.post("/api/loan-quotes", (req, res) => {
    try {
      const parsed = loanQuoteBodySchema.parse(req.body);
      const quote = buildLoanQuote({
        principalMinor: parsed.amount,
        annualRatePercent: parsed.annualRatePercent,
        termMonths: parsed.termMonths,
        frequency: parsed.frequency,
        startDate: parsed.startDate,
        firstPaymentDate: parsed.firstPaymentDate,
      });

      res.json({
        amount: parsed.amount,
        annualRatePercent: parsed.annualRatePercent,
        termMonths: parsed.termMonths,
        frequency: parsed.frequency,
        regularPayment: quote.regularPaymentMinor,
        paymentCount: quote.schedule.length,
        totalRepayment: quote.totalRepaymentMinor,
        totalInterest: quote.totalInterestMinor,
        firstPaymentDate: quote.schedule[0]?.date ?? null,
        lastPaymentDate: quote.schedule.at(-1)?.date ?? null,
        schedule: quote.schedule.map((row) => ({
          index: row.index,
          date: row.date,
          amount: row.amountMinor,
          principal: row.principalMinor,
          interest: row.interestMinor,
          remaining: row.remainingMinor,
        })),
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Invalid quote";
      res.status(400).json({ message });
    }
  });
}
