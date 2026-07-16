import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createTestApp } from "../test/app-factory";
import { registerAccountRoutes, type AccountRepository } from "./account";

function createRepository(): AccountRepository {
  return {
    exportData: vi.fn().mockResolvedValue({
      user: { id: "user-1" },
      profile: null,
      consents: [],
    }),
    createDeletionRequest: vi
      .fn()
      .mockResolvedValue({ id: "deletion-request-1", status: "pending" }),
    deleteSessions: vi.fn().mockResolvedValue(2),
  };
}

describe("account routes", () => {
  it("creates a reviewable deletion request instead of deleting immediately", async () => {
    const repository = createRepository();
    const { app } = createTestApp((testApp) => {
      registerAccountRoutes(testApp, {
        repository,
        requireAuth: (_req, _res, next) => next(),
        getUserId: () => "user-1",
      });
    });

    await request(app)
      .post("/api/account/delete-request")
      .send({ reason: "Больше не использую сервис" })
      .expect(202, {
        id: "deletion-request-1",
        status: "pending",
      });

    expect(repository.createDeletionRequest).toHaveBeenCalledWith(
      "user-1",
      "Больше не использую сервис",
    );
  });

  it("revokes all stored sessions for the authenticated user", async () => {
    const repository = createRepository();
    const { app } = createTestApp((testApp) => {
      registerAccountRoutes(testApp, {
        repository,
        requireAuth: (_req, _res, next) => next(),
        getUserId: () => "user-1",
      });
    });

    await request(app)
      .post("/api/account/logout-all")
      .expect(200, { revokedSessions: 2 });
  });
});
