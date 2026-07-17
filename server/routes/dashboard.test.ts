import express from "express";
import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { registerDashboardRoutes } from "./dashboard";

const loan = (overrides: Record<string, unknown>) => ({
  id: "loan",
  borrowerName: "Иван",
  amount: 100_000,
  remainingAmount: 100_000,
  status: "active",
  schedule: [],
  ...overrides,
});

describe("dashboard routes", () => {
  it("sorts overdue, confirmation, and nearest-date actions in that order", async () => {
    const app = express();
    app.use(express.json());
    registerDashboardRoutes(app, {
      requireAuth: (_req, _res, next) => next(),
      getUserId: () => "user-1",
      getLenderLoans: vi.fn().mockResolvedValue([
        loan({ id: "upcoming", schedule: [
          { id: "later", status: "upcoming", date: "2026-08-20", amount: 20_000 },
          { id: "nearest", status: "upcoming", date: "2026-07-20", amount: 10_000 },
        ] }),
        loan({ id: "confirmation", status: "terms_confirmed" }),
        loan({ id: "overdue", status: "overdue" }),
      ]),
      getBorrowerLoan: vi.fn(),
      hasBorrowerAccess: vi.fn(),
    });

    const response = await request(app).get("/api/dashboard/lender").expect(200);
    expect(response.body.requiredActions.map((item: any) => item.loanId)).toEqual([
      "overdue",
      "confirmation",
      "upcoming",
    ]);
    expect(response.body.requiredActions[2].dueDate).toBe("2026-07-20");
    expect(response.body).toMatchObject({
      activeLoans: expect.any(Array),
      upcomingPayments: expect.any(Array),
      summary: expect.any(Object),
    });
  });

  it("requires a borrower session grant for borrower projection", async () => {
    const app = express();
    app.use(express.json());
    registerDashboardRoutes(app, {
      requireAuth: (_req, _res, next) => next(),
      getUserId: () => "user-1",
      getLenderLoans: vi.fn(),
      getBorrowerLoan: vi.fn().mockResolvedValue(loan({ id: "loan-1" })),
      hasBorrowerAccess: vi.fn().mockResolvedValue(false),
    });

    await request(app).get("/api/dashboard/borrower/loan-1").expect(403);
  });
});
