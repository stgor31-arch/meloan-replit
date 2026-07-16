import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createTestApp } from "../test/app-factory";
import { registerProfileRoutes, type ProfileRepository } from "./profile";

function createRepository(): ProfileRepository {
  return {
    findByUserId: vi.fn().mockResolvedValue(undefined),
    findById: vi.fn(),
    create: vi.fn().mockImplementation(async (input) => ({
      id: "profile-1",
      ...input,
    })),
    update: vi.fn(),
  };
}

describe("profile routes", () => {
  it("does not expose another lender's full profile by id", async () => {
    const repository = createRepository();
    vi.mocked(repository.findById).mockResolvedValue({
      id: "profile-2",
      userId: "user-2",
      name: "Другой кредитор",
      passport: "45 00 123456",
    });
    const { app } = createTestApp((testApp) => {
      registerProfileRoutes(testApp, {
        repository,
        requireAuth: (_req, _res, next) => next(),
        getUserId: () => "user-1",
      });
    });

    await request(app).get("/api/lender-profile/profile-2").expect(403);
  });

  it("creates the basic profile section without passport or payment details", async () => {
    const repository = createRepository();
    const { app } = createTestApp((testApp) => {
      registerProfileRoutes(testApp, {
        repository,
        requireAuth: (_req, _res, next) => next(),
        getUserId: () => "user-1",
      });
    });

    const response = await request(app)
      .patch("/api/my-profile/basic")
      .send({
        name: "Иванов Иван Иванович",
        phone: "+79990000000",
        birthDate: "1990-01-01",
      })
      .expect(200);

    expect(response.body).toMatchObject({
      id: "profile-1",
      userId: "user-1",
      name: "Иванов Иван Иванович",
      passport: null,
      paymentInfo: null,
    });
  });

  it("updates document fields on an existing profile", async () => {
    const repository = createRepository();
    vi.mocked(repository.findByUserId).mockResolvedValue({
      id: "profile-1",
      userId: "user-1",
    });
    vi.mocked(repository.update).mockResolvedValue({
      id: "profile-1",
      passport: "45 00 123456",
      address: "Москва",
    });

    const { app } = createTestApp((testApp) => {
      registerProfileRoutes(testApp, {
        repository,
        requireAuth: (_req, _res, next) => next(),
        getUserId: () => "user-1",
      });
    });

    await request(app)
      .patch("/api/my-profile/documents")
      .send({ passport: "45 00 123456", address: "Москва" })
      .expect(200);

    expect(repository.update).toHaveBeenCalledWith("profile-1", {
      passport: "45 00 123456",
      address: "Москва",
    });
  });
});
