import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createTestApp } from "../test/app-factory";
import { LoanService } from "../services/loan-service";
import { registerLoanRoutes } from "./loans";

const input = {
  lenderProfileId: "profile-1",
  borrowerName: "Иван Иванов",
  borrowerContact: "+79990000000",
  amount: 100_000,
  termMonths: 12,
  ratePercent: 20,
  startDate: "2026-07-16",
  frequency: "monthly",
};

function createService() {
  const drafts = new Map<string, any>();
  const idempotency = new Map<string, any>();
  const createLoan = vi.fn(async () => ({ id: "loan-1" }));
  return {
    createLoan,
    service: new LoanService({
      draftRepository: {
        create: async ({ userId, data }) => {
          const draft = { id: "draft-1", userId, data };
          drafts.set(draft.id, draft);
          return draft;
        },
        findById: async (id) => drafts.get(id),
        update: async (id, patch) => {
          const draft = { ...drafts.get(id), ...patch };
          drafts.set(id, draft);
          return draft;
        },
        delete: async (id) => drafts.delete(id),
      },
      loanRepository: { create: createLoan },
      idempotencyRepository: {
        find: async (scope, key) => idempotency.get(`${scope}:${key}`),
        save: async (scope, key, value) => {
          idempotency.set(`${scope}:${key}`, value);
          return value;
        },
      },
    }),
  };
}

describe("loan routes", () => {
  it("requires an idempotency key and creates one loan for repeated POSTs", async () => {
    const { service, createLoan } = createService();
    const { app } = createTestApp((testApp) => {
      registerLoanRoutes(testApp, {
        service,
        requireAuth: (_req, _res, next) => next(),
        getUserId: () => "user-1",
        verifyLenderProfile: async () => true,
      });
    });

    await request(app).post("/api/loans").send(input).expect(400);
    const first = await request(app)
      .post("/api/loans")
      .set("Idempotency-Key", "key-1")
      .send(input)
      .expect(200);
    const second = await request(app)
      .post("/api/loans")
      .set("Idempotency-Key", "key-1")
      .send(input)
      .expect(200);

    expect(first.body.id).toBe("loan-1");
    expect(second.body.id).toBe("loan-1");
    expect(createLoan).toHaveBeenCalledTimes(1);
  });

  it("creates, reads, updates, and deletes a server draft", async () => {
    const { service } = createService();
    const { app } = createTestApp((testApp) => {
      registerLoanRoutes(testApp, {
        service,
        requireAuth: (_req, _res, next) => next(),
        getUserId: () => "user-1",
        verifyLenderProfile: async () => true,
      });
    });

    const created = await request(app).post("/api/loan-drafts").send(input).expect(201);
    expect(created.body.id).toBe("draft-1");

    await request(app).get("/api/loan-drafts/draft-1").expect(200);
    const updated = await request(app)
      .patch("/api/loan-drafts/draft-1")
      .send({ ...input, borrowerName: "Пётр Петров" })
      .expect(200);
    expect(updated.body.data.borrowerName).toBe("Пётр Петров");

    await request(app).delete("/api/loan-drafts/draft-1").expect(204);
    await request(app).get("/api/loan-drafts/draft-1").expect(404);
  });

  it("accepts an incomplete server draft and partial updates", async () => {
    const { service } = createService();
    const { app } = createTestApp((testApp) => {
      registerLoanRoutes(testApp, {
        service,
        requireAuth: (_req, _res, next) => next(),
        getUserId: () => "user-1",
        verifyLenderProfile: async () => true,
      });
    });

    const created = await request(app)
      .post("/api/loan-drafts")
      .send({ lenderProfileId: "profile-1", borrowerName: "" })
      .expect(201);
    const updated = await request(app)
      .patch(`/api/loan-drafts/${created.body.id}`)
      .send({ borrowerContact: "+79990000000" })
      .expect(200);

    expect(updated.body.data).toMatchObject({
      lenderProfileId: "profile-1",
      borrowerName: "",
      borrowerContact: "+79990000000",
    });
  });
});
