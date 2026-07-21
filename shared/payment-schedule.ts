export function findPayableScheduleItem<T extends { status: string }>(schedule: T[] | undefined): T | undefined {
  return schedule?.find((row) => row.status === "overdue")
    ?? schedule?.find((row) => row.status === "upcoming");
}
