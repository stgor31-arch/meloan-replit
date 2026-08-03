import request from "supertest";
import { describe, expect, it } from "vitest";
import { createTestApp } from "../test/app-factory";
import { buildDemoLoan, registerDemoLoanRoutes } from "./demo-loan";

describe("public demo loan", () => {
  it("builds the approved anonymous schedule with exact principal repayment", () => {
    const demo = buildDemoLoan(new Date("2026-08-03T12:00:00Z"));

    expect(demo).toMatchObject({
      isDemo: true,
      principal: 120_000,
      annualRatePercent: "18",
      termMonths: 12,
      frequency: "monthly",
      lenderLabel: "Займодавец",
      borrowerLabel: "Заёмщик",
    });
    expect(demo.schedule).toHaveLength(12);
    expect(demo.regularPayment).toBe(11_002);
    expect(demo.totalInterest).toBe(12_020);
    expect(demo.totalRepayment).toBe(132_020);
    expect(
      demo.schedule.every((row) => row.amount === row.principal + row.interest),
    ).toBe(true);
    expect(demo.schedule.map((row) => row.status)).toEqual([
      "paid",
      "paid",
      "expected",
      "upcoming",
      "upcoming",
      "upcoming",
      "upcoming",
      "upcoming",
      "upcoming",
      "upcoming",
      "upcoming",
      "upcoming",
    ]);
    expect(demo.schedule[0]).toMatchObject({
      date: "2026-07-03",
      confirmedAt: "2026-07-03",
    });
    expect(demo.schedule[1]).toMatchObject({
      date: "2026-08-03",
      confirmedAt: "2026-08-03",
    });
    expect(demo.schedule[2]).toMatchObject({
      date: "2026-09-03",
      confirmedAt: null,
    });
    expect(demo.schedule.at(-1)?.remaining).toBe(0);
    expect(
      demo.schedule.reduce((total, row) => total + row.principal, 0),
    ).toBe(120_000);
  });

  it("uses the Moscow calendar date independently of the process timezone", () => {
    const previousTimezone = process.env.TZ;
    process.env.TZ = "UTC";

    try {
      const demo = buildDemoLoan(new Date("2026-07-31T21:30:00Z"));

      expect(demo.schedule.slice(0, 3).map((row) => row.date)).toEqual([
        "2026-07-01",
        "2026-08-01",
        "2026-09-01",
      ]);
    } finally {
      process.env.TZ = previousTimezone;
    }
  });

  it("serves fixed terms publicly and does not accept query overrides", async () => {
    const { app } = createTestApp((testApp) => {
      registerDemoLoanRoutes(
        testApp,
        () => new Date("2026-08-03T12:00:00Z"),
      );
    });

    const response = await request(app)
      .get("/api/demo-loan?principal=999999&annualRatePercent=0")
      .expect(200);

    expect(response.body).toMatchObject({
      isDemo: true,
      principal: 120_000,
      annualRatePercent: "18",
      termMonths: 12,
    });
    expect(response.body.schedule).toHaveLength(12);
  });
});
