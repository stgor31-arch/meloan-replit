import request from "supertest";
import { describe, expect, it } from "vitest";
import { createTestApp } from "../test/app-factory";
import { registerLoanQuoteRoutes } from "./loan-quotes";

describe("loan quote routes", () => {
  it("returns a transparent quote before loan creation", async () => {
    const { app } = createTestApp((testApp) => {
      registerLoanQuoteRoutes(testApp);
    });

    const response = await request(app)
      .post("/api/loan-quotes")
      .send({
        amount: 100_000,
        termMonths: 12,
        annualRatePercent: "20",
        frequency: "monthly",
        startDate: "2026-07-16",
      })
      .expect(200);

    expect(response.body).toMatchObject({
      amount: 100_000,
      regularPayment: 9_263,
      paymentCount: 12,
      firstPaymentDate: "2026-08-16",
      lastPaymentDate: "2027-07-16",
    });
    expect(response.body.totalRepayment).toBeGreaterThan(100_000);
    expect(response.body.schedule).toHaveLength(12);
    expect(response.body.schedule.at(-1).remaining).toBe(0);
  });

  it("rejects an invalid annual rate", async () => {
    const { app } = createTestApp((testApp) => {
      registerLoanQuoteRoutes(testApp);
    });

    await request(app)
      .post("/api/loan-quotes")
      .send({
        amount: 100_000,
        termMonths: 12,
        annualRatePercent: "101",
        frequency: "monthly",
        startDate: "2026-07-16",
      })
      .expect(400);
  });
});
