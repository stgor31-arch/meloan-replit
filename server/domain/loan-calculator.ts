import { addDays, addMonths, addWeeks, format, isValid, parseISO } from "date-fns";
import { assertMinorUnits, parseAnnualRatePercent } from "./money";

export type PaymentFrequency = "once" | "monthly" | "weekly" | "daily";

export interface LoanTerms {
  principalMinor: number;
  annualRatePercent: string;
  termMonths: number;
  frequency: PaymentFrequency;
  startDate: string;
  firstPaymentDate?: string;
}

export interface ScheduleRow {
  index: number;
  date: string;
  amountMinor: number;
  principalMinor: number;
  interestMinor: number;
  remainingMinor: number;
}

export interface LoanQuote {
  regularPaymentMinor: number;
  totalRepaymentMinor: number;
  totalInterestMinor: number;
  schedule: ScheduleRow[];
}

export function getPeriodsCount(termMonths: number, frequency: PaymentFrequency): number {
  if (frequency === "weekly") return termMonths * 4;
  if (frequency === "daily") return termMonths * 30;
  return termMonths;
}

export function getRatePerPeriod(ratePercent: number, frequency: PaymentFrequency): number {
  if (frequency === "weekly") return ratePercent / 100 / 52;
  if (frequency === "daily") return ratePercent / 100 / 365;
  return ratePercent / 100 / 12;
}

function addPeriod(date: Date, frequency: PaymentFrequency, periods: number): Date {
  if (frequency === "monthly") return addMonths(date, periods);
  if (frequency === "weekly") return addWeeks(date, periods);
  return addDays(date, periods);
}

function parseDate(value: string, field: string): Date {
  const parsed = parseISO(value);
  if (!isValid(parsed) || format(parsed, "yyyy-MM-dd") !== value) {
    throw new Error(`${field} must use yyyy-MM-dd`);
  }
  return parsed;
}

function getPaymentDate(
  start: Date,
  firstPayment: Date | undefined,
  frequency: PaymentFrequency,
  oneBasedPeriod: number,
): string {
  const date = firstPayment
    ? addPeriod(firstPayment, frequency, oneBasedPeriod - 1)
    : addPeriod(start, frequency, oneBasedPeriod);

  return format(date, "yyyy-MM-dd");
}

export function buildLoanQuote(terms: LoanTerms): LoanQuote {
  const principalMinor = assertMinorUnits(terms.principalMinor, "principalMinor");
  if (principalMinor === 0) {
    throw new Error("principalMinor must be greater than zero");
  }
  if (!Number.isSafeInteger(terms.termMonths) || terms.termMonths <= 0) {
    throw new Error("termMonths must be a positive integer");
  }

  const annualRatePercent = parseAnnualRatePercent(terms.annualRatePercent);
  const start = parseDate(terms.startDate, "startDate");
  const firstPayment = terms.firstPaymentDate
    ? parseDate(terms.firstPaymentDate, "firstPaymentDate")
    : undefined;

  if (firstPayment && firstPayment <= start) {
    throw new Error("firstPaymentDate must be after startDate");
  }

  if (terms.frequency === "once") {
    const interestMinor = Math.round(
      principalMinor * (annualRatePercent / 100) * (terms.termMonths / 12),
    );
    const amountMinor = principalMinor + interestMinor;
    const date = firstPayment
      ? format(firstPayment, "yyyy-MM-dd")
      : format(addMonths(start, terms.termMonths), "yyyy-MM-dd");

    return {
      regularPaymentMinor: amountMinor,
      totalRepaymentMinor: amountMinor,
      totalInterestMinor: interestMinor,
      schedule: [
        {
          index: 0,
          date,
          amountMinor,
          principalMinor,
          interestMinor,
          remainingMinor: 0,
        },
      ],
    };
  }

  const periods = getPeriodsCount(terms.termMonths, terms.frequency);
  const ratePerPeriod = getRatePerPeriod(annualRatePercent, terms.frequency);
  const regularPaymentMinor = Math.round(
    ratePerPeriod > 0
      ? (principalMinor * ratePerPeriod) /
          (1 - Math.pow(1 + ratePerPeriod, -periods))
      : principalMinor / periods,
  );

  const schedule: ScheduleRow[] = [];
  let remainingMinor = principalMinor;

  for (let oneBasedPeriod = 1; oneBasedPeriod <= periods; oneBasedPeriod += 1) {
    const interestMinor = Math.round(remainingMinor * ratePerPeriod);
    const isFinalPeriod = oneBasedPeriod === periods;
    const principalForPeriod = isFinalPeriod
      ? remainingMinor
      : regularPaymentMinor - interestMinor;

    if (principalForPeriod <= 0) {
      throw new Error("regular payment does not cover accrued interest");
    }

    const amountMinor = principalForPeriod + interestMinor;
    remainingMinor = Math.max(0, remainingMinor - principalForPeriod);

    schedule.push({
      index: oneBasedPeriod - 1,
      date: getPaymentDate(
        start,
        firstPayment,
        terms.frequency,
        oneBasedPeriod,
      ),
      amountMinor,
      principalMinor: principalForPeriod,
      interestMinor,
      remainingMinor,
    });
  }

  const totalRepaymentMinor = schedule.reduce(
    (total, row) => total + row.amountMinor,
    0,
  );

  return {
    regularPaymentMinor,
    totalRepaymentMinor,
    totalInterestMinor: totalRepaymentMinor - principalMinor,
    schedule,
  };
}
