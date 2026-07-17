import { describe, expect, it } from "vitest";
import { projectOverdue } from "./overdue-service";
describe("overdue projection", () => {
  it("marks past unpaid rows and the loan overdue without adding penalties", () => {
    const result = projectOverdue({ loanStatus: "active", schedule: [{ id: "past", date: "2026-07-16", status: "upcoming", amount: 10_000 }, { id: "future", date: "2026-07-18", status: "upcoming", amount: 10_000 }] }, new Date("2026-07-17T12:00:00Z"));
    expect(result.loanStatus).toBe("overdue");
    expect(result.schedule[0].status).toBe("overdue");
    expect(result.schedule[0].amount).toBe(10_000);
    expect(result).not.toHaveProperty("penalty");
  });
  it("returns an overdue loan to active when no overdue rows remain", () => {
    const result = projectOverdue({ loanStatus: "overdue", schedule: [{ id: "future", date: "2026-07-18", status: "upcoming", amount: 10_000 }] }, new Date("2026-07-17T12:00:00Z"));
    expect(result.loanStatus).toBe("active");
  });
});
