export function projectOverdue(input: { loanStatus: string; schedule: Array<{ id: string; date: string; status: string; amount: number }> }, now = new Date()) {
  const today = now.toISOString().slice(0, 10);
  let hasOverdue = false;
  const schedule = input.schedule.map((row) => {
    if (row.status === "upcoming" && row.date < today) { hasOverdue = true; return { ...row, status: "overdue" }; }
    if (row.status === "overdue") hasOverdue = true;
    return row;
  });
  const loanStatus = hasOverdue && input.loanStatus === "active"
    ? "overdue"
    : !hasOverdue && input.loanStatus === "overdue"
      ? "active"
      : input.loanStatus;
  return { loanStatus, schedule };
}

export interface OverdueRepository {
  listActiveLoanIds(): Promise<string[]>;
  projectLocked(loanId: string, now: Date): Promise<void>;
}
export async function runOverdueProjection(repository: OverdueRepository, now = new Date()) {
  for (const loanId of await repository.listActiveLoanIds()) await repository.projectLocked(loanId, now);
}

let overdueTimer: NodeJS.Timeout | undefined;
export function startOverdueProjectionJob(repository: OverdueRepository) {
  if (overdueTimer) return;
  const run = () => { void runOverdueProjection(repository).catch((error) => console.error("Overdue projection failed:", error)); };
  run();
  overdueTimer = setInterval(run, 60 * 60_000);
  overdueTimer.unref?.();
}
