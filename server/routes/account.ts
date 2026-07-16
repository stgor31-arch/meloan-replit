import type { Express, RequestHandler } from "express";
import { z } from "zod";

const deletionRequestSchema = z.object({
  reason: z.string().trim().max(1000).optional().default(""),
});

export interface AccountRepository {
  exportData(userId: string): Promise<Record<string, unknown>>;
  createDeletionRequest(
    userId: string,
    reason: string,
  ): Promise<{ id: string; status: string }>;
  deleteSessions(userId: string): Promise<number>;
}

export function registerAccountRoutes(
  app: Express,
  options: {
    repository: AccountRepository;
    requireAuth: RequestHandler;
    getUserId: (req: any) => string;
  },
): void {
  const { repository, requireAuth, getUserId } = options;

  app.get("/api/account/export", requireAuth, async (req: any, res) => {
    const data = await repository.exportData(getUserId(req));
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="meloan-data-${new Date().toISOString().slice(0, 10)}.json"`,
    );
    res.json(data);
  });

  app.post("/api/account/delete-request", requireAuth, async (req: any, res) => {
    try {
      const parsed = deletionRequestSchema.parse(req.body);
      const request = await repository.createDeletionRequest(
        getUserId(req),
        parsed.reason,
      );
      res.status(202).json(request);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Invalid deletion request";
      res.status(400).json({ message });
    }
  });

  app.post("/api/account/logout-all", requireAuth, async (req: any, res) => {
    const revokedSessions = await repository.deleteSessions(getUserId(req));
    if (typeof req.logout === "function") {
      req.logout(() => {});
    }
    res.json({ revokedSessions });
  });
}
