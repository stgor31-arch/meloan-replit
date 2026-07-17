import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createTestApp } from "../test/app-factory";
import { registerPlanRoutes, type PlanInterestRepository } from "./plans";

function setup(activeLoans = 4) {
  const repository: PlanInterestRepository = { recordInterest: vi.fn().mockResolvedValue({ id: "interest-1" }) };
  const { app } = createTestApp((testApp) => registerPlanRoutes(testApp, {
    repository,
    requireAuth: (_req, _res, next) => next(),
    getUserId: () => "user-1",
    getActiveLoanCount: vi.fn().mockResolvedValue(activeLoans),
  }));
  return { app, repository };
}

describe("plan discovery routes", () => {
  it("returns server-configured plans without enabling paid checkout", async () => {
    const { app } = setup();
    const response = await request(app).get("/api/plans").expect(200);
    expect(response.body.map((plan: any) => plan.code)).toEqual(["free", "expert", "pro"]);
    expect(response.body.find((plan: any) => plan.code === "expert")).toMatchObject({ availability: "coming_soon", checkoutEnabled: false });
  });

  it("reports usage without enforcing the indicative free limit", async () => {
    const { app } = setup(4);
    await request(app).get("/api/account/plan-usage").expect(200, {
      currentPlan: "free", activeLoans: 4, indicativeLimit: 2, enforcementEnabled: false,
    });
  });

  it("records interest but never changes the user's plan", async () => {
    const { app, repository } = setup();
    await request(app).post("/api/plans/interest").send({ planCode: "expert" }).expect(202, {
      recorded: true, currentPlan: "free", planChanged: false,
    });
    expect(repository.recordInterest).toHaveBeenCalledWith("user-1", "expert");
  });
});
