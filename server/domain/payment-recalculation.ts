import { addDays, addMonths, addWeeks, differenceInDays, format, parseISO } from "date-fns";
import { getRatePerPeriod, type PaymentFrequency } from "./loan-calculator";

export type OverpaymentStrategy = "reduce_term" | "reduce_payment";
export interface RecalculationRow { id?: string; date: string; amount: number; principalPart: number; interestPart: number; remainingAfter: number; status: "paid" | "upcoming" | "overdue"; paidDate?: string | null; paidAmount?: number | null }

function addPeriod(date: Date, frequency: PaymentFrequency, count: number) {
  if (frequency === "monthly") return addMonths(date, count);
  if (frequency === "weekly") return addWeeks(date, count);
  return addDays(date, count);
}

function paymentFor(principal: number, rate: number, periods: number): number {
  if (principal <= 0 || periods <= 0) return 0;
  if (rate === 0) return Math.ceil(principal / periods);
  return Math.ceil((principal * rate) / (1 - Math.pow(1 + rate, -periods)));
}

function periodsFor(principal: number, payment: number, rate: number): number {
  if (principal <= 0) return 0;
  if (rate === 0) return Math.ceil(principal / payment);
  if (payment <= principal * rate) return Number.MAX_SAFE_INTEGER;
  return Math.ceil(-Math.log(1 - principal * rate / payment) / Math.log(1 + rate));
}

function buildFuture(principal: number, payment: number, periods: number, rate: number, frequency: PaymentFrequency, from: string, dates: string[]): RecalculationRow[] {
  let remaining = principal;
  return Array.from({ length: periods }, (_, index) => {
    const interestPart = Math.max(0, Math.round(remaining * rate));
    const principalPart = index === periods - 1 ? remaining : Math.max(0, Math.min(remaining, payment - interestPart));
    const amount = principalPart + interestPart;
    remaining = Math.max(0, remaining - principalPart);
    return { date: dates[index] ?? format(addPeriod(parseISO(from), frequency, index + 1), "yyyy-MM-dd"), amount, principalPart, interestPart, remainingAfter: remaining, status: "upcoming" as const };
  });
}

export function recalculatePayment(input: {
  remainingPrincipal: number; annualRatePercent: number; frequency: PaymentFrequency;
  regularPayment: number; paymentAmount: number; paidAt: string;
  strategy?: OverpaymentStrategy; schedule: RecalculationRow[]; accrualStartDate?: string;
}) {
  if (input.strategy && !["reduce_term", "reduce_payment"].includes(input.strategy)) throw new Error("Unsupported payment strategy");
  const paidRows = input.schedule.filter((row) => row.status === "paid");
  const dueRows = input.schedule.filter((row) => row.status === "overdue" || row.status === "upcoming");
  const next = dueRows[0];
  if (!next) throw new Error("No upcoming payment");
  const lastPaid = paidRows.at(-1);
  const accrualStart = lastPaid?.paidDate ?? lastPaid?.date ?? input.accrualStartDate ?? next.date;
  const totalDays = Math.max(1, differenceInDays(parseISO(next.date), parseISO(accrualStart)));
  const elapsedDays = Math.max(0, Math.min(totalDays, differenceInDays(parseISO(input.paidAt), parseISO(accrualStart))));
  const accruedInterest = input.paidAt >= next.date ? next.interestPart : Math.round(next.interestPart * elapsedDays / totalDays);
  const interestCharged = Math.max(0, Math.min(input.paymentAmount, accruedInterest));
  if (input.paymentAmount > input.remainingPrincipal + interestCharged) throw new Error("Payment exceeds payoff amount");
  const principalPaid = Math.max(0, Math.min(input.remainingPrincipal, input.paymentAmount - interestCharged));
  const remainingPrincipal = Math.max(0, input.remainingPrincipal - principalPaid);
  const paidCurrent: RecalculationRow = { ...next, id: undefined, amount: input.paymentAmount, status: "paid", paidDate: input.paidAt, paidAmount: input.paymentAmount, principalPart: principalPaid, interestPart: interestCharged, remainingAfter: remainingPrincipal };
  const installmentSatisfied = input.paymentAmount >= next.amount;
  const oldTerm = Math.max(1, dueRows.length - (installmentSatisfied ? 1 : 0));
  const rate = getRatePerPeriod(input.annualRatePercent, input.frequency);
  if (remainingPrincipal === 0) return { oldTerm, newTerm: 0, oldRegularPayment: input.regularPayment, newRegularPayment: 0, interestSavings: Math.max(0, dueRows.reduce((sum, row) => sum + row.interestPart, 0) - interestCharged), principalPaid, interestCharged, remainingPrincipal, status: "closed" as const, schedule: [...paidRows, paidCurrent] };
  if (!installmentSatisfied) {
    const residual: RecalculationRow = { ...next, amount: next.amount - input.paymentAmount, principalPart: Math.max(0, next.principalPart - principalPaid), interestPart: Math.max(0, next.interestPart - interestCharged), remainingAfter: next.remainingAfter };
    return { oldTerm: dueRows.length, newTerm: dueRows.length, oldRegularPayment: input.regularPayment, newRegularPayment: input.regularPayment, interestSavings: 0, principalPaid, interestCharged, remainingPrincipal, status: "active" as const, schedule: [...paidRows, paidCurrent, residual, ...dueRows.slice(1)] };
  }
  if (!input.strategy) {
    return { oldTerm, newTerm: oldTerm, oldRegularPayment: input.regularPayment, newRegularPayment: input.regularPayment, interestSavings: 0, principalPaid, interestCharged, remainingPrincipal, status: "active" as const, schedule: [...paidRows, paidCurrent, ...dueRows.slice(1)] };
  }
  if (dueRows.slice(1).some((row) => row.status === "overdue")) throw new Error("Resolve overdue installments before recalculation");
  if (input.frequency === "once") {
    const remainingInterest = Math.max(0, next.interestPart - interestCharged);
    const future: RecalculationRow = { date: next.date, amount: remainingPrincipal + remainingInterest, principalPart: remainingPrincipal, interestPart: remainingInterest, remainingAfter: 0, status: "upcoming" };
    return { oldTerm: 1, newTerm: 1, oldRegularPayment: input.regularPayment, newRegularPayment: future.amount, interestSavings: 0, principalPaid, interestCharged, remainingPrincipal, status: "active" as const, schedule: [...paidRows, paidCurrent, future] };
  }
  const strategy = input.strategy;
  const periodsRemaining = oldTerm;
  const newTerm = strategy === "reduce_term" ? Math.min(periodsRemaining, periodsFor(remainingPrincipal, input.regularPayment, rate)) : periodsRemaining;
  const newRegularPayment = strategy === "reduce_term" ? input.regularPayment : paymentFor(remainingPrincipal, rate, periodsRemaining);
  const futureDates = dueRows.slice(1).map((row) => row.date);
  const future = buildFuture(remainingPrincipal, newRegularPayment, newTerm, rate, input.frequency, input.paidAt, futureDates);
  const oldInterest = dueRows.slice(1).reduce((sum, row) => sum + row.interestPart, 0);
  const newInterest = future.reduce((sum, row) => sum + row.interestPart, 0);
  return { oldTerm, newTerm, oldRegularPayment: input.regularPayment, newRegularPayment, interestSavings: Math.max(0, oldInterest - newInterest), principalPaid, interestCharged, remainingPrincipal, status: "active" as const, schedule: [...paidRows, paidCurrent, ...future] };
}
