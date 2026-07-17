import express from "express";
import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { registerPaymentRoutes } from "./payments";

function setup() {
  const service: any = { previewPaymentConfirmation: vi.fn().mockResolvedValue({ newTerm: 3 }), confirm: vi.fn(), repository: { createRequest: vi.fn(), rejectRequest: vi.fn(), disputeRequest: vi.fn() } };
  const app = express(); app.use(express.json());
  registerPaymentRoutes(app, { service, repository: service.repository, requireAuth: (_req, _res, next) => next(), getUserId: () => "user", verifyLoanOwner: vi.fn().mockResolvedValue(true), hasBorrowerAccess: vi.fn().mockResolvedValue(true), getRequestLoanId: vi.fn().mockResolvedValue("loan-1") });
  return { app, service };
}
describe("payment routes", () => {
  it("rejects a third recalculation strategy", async () => {
    const { app, service } = setup();
    await request(app).post("/api/payment-requests/request-1/preview").send({ amountMinor: 10_000, paidAt: "2026-07-17", strategy: "write_off" }).expect(400);
    expect(service.previewPaymentConfirmation).not.toHaveBeenCalled();
  });
  it("returns a non-mutating preview for an authorized lender", async () => {
    const { app, service } = setup();
    const response = await request(app).post("/api/payment-requests/request-1/preview").send({ amountMinor: 10_000, paidAt: "2026-07-17", strategy: "reduce_term" }).expect(200);
    expect(response.body.newTerm).toBe(3);
    expect(service.previewPaymentConfirmation).toHaveBeenCalledOnce();
  });
});
