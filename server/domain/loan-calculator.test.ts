import { describe, expect, it } from "vitest";
import { buildLoanQuote } from "./loan-calculator";

describe("buildLoanQuote", () => {
  it("builds a zero-interest monthly schedule with an exact zero remainder", () => {
    const quote = buildLoanQuote({
      principalMinor: 120_000,
      annualRatePercent: "0",
      termMonths: 12,
      frequency: "monthly",
      startDate: "2026-01-15",
    });

    expect(quote.regularPaymentMinor).toBe(10_000);
    expect(quote.totalRepaymentMinor).toBe(120_000);
    expect(quote.totalInterestMinor).toBe(0);
    expect(quote.schedule).toHaveLength(12);
    expect(quote.schedule.at(-1)).toMatchObject({
      date: "2027-01-15",
      remainingMinor: 0,
    });
  });

  it("builds the current monthly annuity example", () => {
    const quote = buildLoanQuote({
      principalMinor: 100_000,
      annualRatePercent: "20",
      termMonths: 12,
      frequency: "monthly",
      startDate: "2026-07-16",
    });

    expect(quote.regularPaymentMinor).toBe(9_263);
    expect(quote.schedule).toHaveLength(12);
    expect(quote.schedule.at(-1)?.remainingMinor).toBe(0);
    expect(
      quote.schedule.reduce((sum, row) => sum + row.principalMinor, 0),
    ).toBe(100_000);
    expect(quote.totalRepaymentMinor).toBe(
      quote.schedule.reduce((sum, row) => sum + row.amountMinor, 0),
    );
  });

  it("builds a weekly schedule using four periods per month", () => {
    const quote = buildLoanQuote({
      principalMinor: 80_000,
      annualRatePercent: "15",
      termMonths: 3,
      frequency: "weekly",
      startDate: "2026-07-16",
    });

    expect(quote.schedule).toHaveLength(12);
    expect(quote.schedule[0].date).toBe("2026-07-23");
    expect(quote.schedule.at(-1)?.remainingMinor).toBe(0);
  });

  it("builds a daily schedule using thirty periods per month", () => {
    const quote = buildLoanQuote({
      principalMinor: 30_000,
      annualRatePercent: "10",
      termMonths: 1,
      frequency: "daily",
      startDate: "2026-07-16",
    });

    expect(quote.schedule).toHaveLength(30);
    expect(quote.schedule[0].date).toBe("2026-07-17");
    expect(quote.schedule.at(-1)?.date).toBe("2026-08-15");
    expect(quote.schedule.at(-1)?.remainingMinor).toBe(0);
  });

  it("builds a one-time repayment", () => {
    const quote = buildLoanQuote({
      principalMinor: 100_000,
      annualRatePercent: "20",
      termMonths: 12,
      frequency: "once",
      startDate: "2026-07-16",
    });

    expect(quote.regularPaymentMinor).toBe(120_000);
    expect(quote.totalRepaymentMinor).toBe(120_000);
    expect(quote.totalInterestMinor).toBe(20_000);
    expect(quote.schedule).toEqual([
      {
        index: 0,
        date: "2027-07-16",
        amountMinor: 120_000,
        principalMinor: 100_000,
        interestMinor: 20_000,
        remainingMinor: 0,
      },
    ]);
  });

  it("adjusts the final payment instead of leaving a rounding remainder", () => {
    const quote = buildLoanQuote({
      principalMinor: 100_001,
      annualRatePercent: "0",
      termMonths: 3,
      frequency: "monthly",
      startDate: "2026-01-01",
    });

    expect(quote.schedule.map((row) => row.amountMinor)).toEqual([
      33_334,
      33_334,
      33_333,
    ]);
    expect(quote.schedule.at(-1)?.remainingMinor).toBe(0);
  });

  it.each([
    {
      principalMinor: 0,
      annualRatePercent: "20",
      termMonths: 12,
      frequency: "monthly" as const,
      startDate: "2026-01-01",
    },
    {
      principalMinor: 100_000,
      annualRatePercent: "101",
      termMonths: 12,
      frequency: "monthly" as const,
      startDate: "2026-01-01",
    },
    {
      principalMinor: 100_000,
      annualRatePercent: "20",
      termMonths: 0,
      frequency: "monthly" as const,
      startDate: "2026-01-01",
    },
  ])("rejects invalid terms: $principalMinor/$annualRatePercent/$termMonths", (terms) => {
    expect(() => buildLoanQuote(terms)).toThrow();
  });
});
