import { addDays, format, parseISO } from "date-fns";

export type PaymentReminderKind = "due_tomorrow" | "overdue";

export function classifyPaymentReminder(
  item: { status: string; date: string },
  loanStatus: string,
  today: string,
): PaymentReminderKind | null {
  if (item.status === "overdue" && loanStatus === "overdue" && item.date < today) return "overdue";
  const tomorrow = format(addDays(parseISO(today), 1), "yyyy-MM-dd");
  if (item.status === "upcoming" && loanStatus === "active" && item.date === tomorrow) return "due_tomorrow";
  return null;
}
