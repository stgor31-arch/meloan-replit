import express, { type ErrorRequestHandler } from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { requireSameOriginForSessionMutation } from "./authorization";
import { setSensitiveInvitationCacheControl } from "./invitation-cache";

function createProductionOrderApp() {
  const app = express();
  app.use(setSensitiveInvitationCacheControl);
  app.use(express.json());
  app.use(express.urlencoded({ extended: false }));
  app.use("/api", requireSameOriginForSessionMutation);
  app.post("/api/invitations/:token/accept", (_req, res) => res.json({ ok: true }));
  app.post("/api/loans/:id/invitations", (_req, res) => res.status(201).json({ ok: true }));
  app.post("/api/change", (_req, res) => res.json({ ok: true }));
  const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
    res.status(error.status || error.statusCode || 500).json({ message: "Request failed" });
  };
  app.use(errorHandler);
  return app;
}

describe("early sensitive invitation cache control", () => {
  it("protects the exact invitations collection path", async () => {
    const response = await request(createProductionOrderApp())
      .get("/api/invitations")
      .expect(404);

    expect(response.headers["cache-control"]).toBe("no-store, private");
  });

  it("survives malformed JSON errors before invitation routes run", async () => {
    const response = await request(createProductionOrderApp())
      .post("/api/invitations/secret-token/accept")
      .set("Content-Type", "application/json")
      .send('{"broken":')
      .expect(400);

    expect(response.headers["cache-control"]).toBe("no-store, private");
  });

  it("survives same-origin rejection before invitation routes run", async () => {
    const response = await request(createProductionOrderApp())
      .post("/api/invitations/secret-token/accept")
      .set("Cookie", "connect.sid=signed")
      .set("Origin", "https://evil.example")
      .send({})
      .expect(403);

    expect(response.headers["cache-control"]).toBe("no-store, private");
  });

  it("protects creation parser errors before authentication or routes run", async () => {
    const response = await request(createProductionOrderApp())
      .post("/api/loans/loan-1/invitations")
      .set("Content-Type", "application/json")
      .send('{"broken":')
      .expect(400);

    expect(response.headers["cache-control"]).toBe("no-store, private");
  });

  it("does not add the special cache policy to unrelated API paths", async () => {
    const response = await request(createProductionOrderApp())
      .post("/api/change")
      .send({})
      .expect(200);

    expect(response.headers["cache-control"]).toBeUndefined();
  });
});
