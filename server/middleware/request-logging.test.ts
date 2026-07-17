import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createTestApp } from "../test/app-factory";
import { createApiRequestLogger } from "./request-logging";

describe("API request logging", () => {
  it("logs metadata without serializing sensitive response bodies", async () => {
    const write = vi.fn();
    const { app } = createTestApp((testApp) => {
      testApp.use(createApiRequestLogger(write));
      testApp.get("/api/private", (_req, res) => res.json({ passport: "45 00 123456", token: "secret" }));
    });
    const response = await request(app).get("/api/private").set("X-Request-Id", "test-request").expect(200);
    expect(response.headers["x-request-id"]).toBe("test-request");
    const line = write.mock.calls[0][0];
    expect(line).toContain("request_id=test-request method=GET route=/api/private status=200 duration_ms=");
    expect(line).not.toMatch(/passport|123456|secret/);
  });

  it("logs the route template without invitation bearer tokens", async () => {
    const write = vi.fn();
    const { app } = createTestApp((testApp) => {
      testApp.use(createApiRequestLogger(write));
      testApp.get("/api/invitations/:token", (_req, res) => res.json({ ok: true }));
    });
    await request(app).get("/api/invitations/super-secret-bearer-token").expect(200);
    const line = write.mock.calls[0][0];
    expect(line).toContain("route=/api/invitations/:token");
    expect(line).not.toContain("super-secret-bearer-token");
  });
});
