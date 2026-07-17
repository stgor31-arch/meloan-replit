import request from "supertest";
import { describe, expect, it } from "vitest";
import { createTestApp } from "../test/app-factory";
import { requireSameOriginForSessionMutation, setSecurityHeaders } from "./authorization";

describe("security middleware", () => {
  it("sets browser hardening headers", async () => {
    const { app } = createTestApp((testApp) => { testApp.use(setSecurityHeaders); testApp.get("/health", (_req, res) => res.json({ ok: true })); });
    const response = await request(app).get("/health").expect(200);
    expect(response.headers["x-frame-options"]).toBe("DENY");
    expect(response.headers["x-content-type-options"]).toBe("nosniff");
    expect(response.headers["permissions-policy"]).toContain("payment=()");
  });

  it("rejects cross-site cookie-authenticated mutations", async () => {
    const { app } = createTestApp((testApp) => { testApp.use(requireSameOriginForSessionMutation); testApp.post("/api/change", (_req, res) => res.json({ ok: true })); });
    await request(app).post("/api/change").set("Cookie", "connect.sid=signed").set("Origin", "https://evil.example").expect(403);
    await request(app).post("/api/change").set("Cookie", "connect.sid=signed").set("Origin", "http://127.0.0.1").set("Host", "127.0.0.1").expect(200);
  });

  it("does not block tokenless public mutations before a session exists", async () => {
    const { app } = createTestApp((testApp) => { testApp.use(requireSameOriginForSessionMutation); testApp.post("/api/auth/telegram", (_req, res) => res.json({ ok: true })); });
    await request(app).post("/api/auth/telegram").expect(200);
  });
});
