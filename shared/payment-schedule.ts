export function findPayableScheduleItem<T extends { status: string }>(schedule: T[] | undefined): T | undefined {
  return schedule?.find((row) => row.status === "overdue")
    ?? schedule?.find((row) => row.status === "upcoming");
}

export function requiresPaymentStrategy(input: {
  frequency: "once" | "monthly" | "weekly" | "daily";
  paymentAmount: number;
  scheduledAmount: number;
  paidAt: string;
  scheduledAt: string;
}): boolean {
  if (input.frequency === "once" || input.scheduledAmount <= 0) return false;

  const isEarly = input.paidAt < input.scheduledAt;
  return input.paymentAmount > input.scheduledAmount
    || (isEarly && input.paymentAmount >= input.scheduledAmount);
}
