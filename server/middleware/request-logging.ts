import { randomUUID } from "node:crypto";
import type { RequestHandler } from "express";

export function createApiRequestLogger(write: (message: string) => void): RequestHandler {
  return (req, res, next) => {
    const supplied = req.get("x-request-id");
    const requestId = supplied && /^[A-Za-z0-9._-]{1,100}$/.test(supplied) ? supplied : randomUUID();
    const startedAt = Date.now();
    res.setHeader("X-Request-Id", requestId);
    res.on("finish", () => {
      if (!req.path.startsWith("/api")) return;
      const routePath = typeof req.route?.path === "string"
        ? `${req.baseUrl}${req.route.path}`
        : "/api/unmatched";
      write(`request_id=${requestId} method=${req.method} route=${routePath} status=${res.statusCode} duration_ms=${Date.now() - startedAt}`);
    });
    next();
  };
}
