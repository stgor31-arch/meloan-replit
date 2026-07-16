import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createTestApp } from "../test/app-factory";
import {
  registerDocumentRoutes,
  type DocumentRouteRepository,
} from "./documents";

function createRepository(): DocumentRouteRepository {
  return {
    findCurrentPublished: vi.fn().mockResolvedValue({
      id: "doc-1",
      type: "privacy",
      version: "1.0",
      title: "Политика",
      content: "Текст",
      contentHash: "hash",
      status: "published",
      publishedAt: new Date("2026-07-16T10:00:00.000Z"),
      createdAt: new Date("2026-07-16T09:00:00.000Z"),
    }),
    findByTypeAndVersion: vi.fn(),
    findById: vi.fn().mockResolvedValue({
      id: "doc-1",
      type: "privacy",
      version: "1.0",
      contentHash: "hash",
      status: "published",
    }),
    createConsent: vi.fn().mockResolvedValue({ id: "consent-1" }),
    listConsents: vi.fn().mockResolvedValue([]),
  };
}

describe("document routes", () => {
  it("returns the current published document", async () => {
    const repository = createRepository();
    const { app } = createTestApp((testApp) => {
      registerDocumentRoutes(testApp, {
        repository,
        requireAuth: (_req, _res, next) => next(),
        getUserId: () => "user-1",
      });
    });

    const response = await request(app)
      .get("/api/documents/privacy/current")
      .expect(200);

    expect(response.body).toMatchObject({
      type: "privacy",
      version: "1.0",
      status: "published",
    });
  });

  it("records consent only for a published document version", async () => {
    const repository = createRepository();
    const { app } = createTestApp((testApp) => {
      registerDocumentRoutes(testApp, {
        repository,
        requireAuth: (_req, _res, next) => next(),
        getUserId: () => "user-1",
      });
    });

    await request(app)
      .post("/api/consents")
      .send({
        documentVersionId: "doc-1",
        loanId: null,
        context: { source: "profile" },
      })
      .expect(201, { id: "consent-1" });

    expect(repository.createConsent).toHaveBeenCalledWith(
      expect.objectContaining({
        subjectType: "user",
        subjectId: "user-1",
        documentVersionId: "doc-1",
      }),
    );
  });
});
