import request from "supertest";
import { describe, it } from "vitest";
import { createTestApp } from "./app-factory";

describe("createTestApp", () => {
  it("runs an isolated Express route without opening a port", async () => {
    const { app } = createTestApp((testApp) => {
      testApp.get("/health", (_req, res) => {
        res.json({ status: "ok" });
      });
    });

    await request(app).get("/health").expect(200, { status: "ok" });
  });
});
