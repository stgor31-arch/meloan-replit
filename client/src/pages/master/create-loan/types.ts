export type PaymentFrequency = "once" | "monthly" | "weekly" | "daily";

export interface LoanQuoteRequest {
  amount: number;
  termMonths: number;
  annualRatePercent: string;
  frequency: PaymentFrequency;
  startDate: string;
  firstPaymentDate?: string;
}

export interface LoanQuote {
  amount: number;
  annualRatePercent: string;
  termMonths: number;
  frequency: PaymentFrequency;
  regularPayment: number;
  paymentCount: number;
  totalRepayment: number;
  totalInterest: number;
  firstPaymentDate: string;
  lastPaymentDate: string;
  schedule: Array<{
    index: number;
    date: string;
    amount: number;
    principal: number;
    interest: number;
    remaining: number;
  }>;
}

export interface CreateLoanWizardData {
  borrowerName: string;
  borrowerContact: string;
  borrowerNote: string;
  terms: LoanQuoteRequest;
}

export interface CreateLoanCommand {
  lenderProfileId: string;
  borrowerName: string;
  borrowerContact: string;
  amount: number;
  termMonths: number;
  ratePercent: number;
  startDate: string;
  frequency: PaymentFrequency;
}

export function formatRubles(value: number): string {
  return `${value.toLocaleString("ru-RU").replace(/[\u00a0\u202f]/g, " ")} ₽`;
}
