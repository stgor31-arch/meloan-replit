import type { Express, RequestHandler } from "express";
import { z } from "zod";
import {
  IdempotencyConflictError,
  type LoanService,
} from "../services/loan-service";

const loanInputSchema = z.object({
  lenderProfileId: z.string().min(1),
  borrowerName: z.string().trim().min(1),
  borrowerContact: z.string().trim().min(1),
  amount: z.number().int().positive(),
  termMonths: z.number().int().positive().max(360),
  ratePercent: z.number().min(0).max(1000),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  frequency: z.enum(["once", "monthly", "weekly", "daily"]),
});
const loanDraftSchema = loanInputSchema.partial().extend({
  lenderProfileId: z.string().min(1),
  borrowerName: z.string().optional(),
});
const loanDraftPatchSchema = loanInputSchema.partial();

interface LoanRouteDependencies {
  service: LoanService;
  requireAuth: RequestHandler;
  getUserId(req: unknown): string;
  verifyLenderProfile(userId: string, lenderProfileId: string): Promise<boolean>;
}

export function registerLoanRoutes(
  app: Express,
  dependencies: LoanRouteDependencies,
): void {
  const { service, requireAuth, getUserId, verifyLenderProfile } = dependencies;

  app.post("/api/loan-drafts", requireAuth, async (req, res) => {
    try {
      const userId = getUserId(req);
      const data = loanDraftSchema.parse(req.body);
      if (!(await verifyLenderProfile(userId, data.lenderProfileId))) {
        return res.status(403).json({ message: "Forbidden" });
      }
      const draft = await service.createDraft(userId, data);
      res.status(201).json(draft);
    } catch (error) {
      res.status(400).json({ message: error instanceof Error ? error.message : "Invalid draft" });
    }
  });

  app.get("/api/loan-drafts/:id", requireAuth, async (req, res) => {
    const draft = await service.getDraft(getUserId(req), req.params.id);
    if (!draft) return res.status(404).json({ message: "Not found" });
    res.json(draft);
  });

  app.patch("/api/loan-drafts/:id", requireAuth, async (req, res) => {
    try {
      const userId = getUserId(req);
      const data = loanDraftPatchSchema.parse(req.body);
      const current = await service.getDraft(userId, req.params.id);
      if (!current) return res.status(404).json({ message: "Not found" });
      const lenderProfileId = data.lenderProfileId ?? current.data.lenderProfileId;
      if (!lenderProfileId || !(await verifyLenderProfile(userId, lenderProfileId))) {
        return res.status(403).json({ message: "Forbidden" });
      }
      const draft = await service.updateDraft(userId, req.params.id, data);
      if (!draft) return res.status(404).json({ message: "Not found" });
      res.json(draft);
    } catch (error) {
      res.status(400).json({ message: error instanceof Error ? error.message : "Invalid draft" });
    }
  });

  app.delete("/api/loan-drafts/:id", requireAuth, async (req, res) => {
    const deleted = await service.deleteDraft(getUserId(req), req.params.id);
    if (!deleted) return res.status(404).json({ message: "Not found" });
    res.status(204).end();
  });

  app.post("/api/loans", requireAuth, async (req, res) => {
    try {
      const key = req.get("Idempotency-Key") ?? "";
      const userId = getUserId(req);
      const data = loanInputSchema.parse(req.body);
      if (!(await verifyLenderProfile(userId, data.lenderProfileId))) {
        return res.status(403).json({ message: "Forbidden" });
      }
      const loan = await service.createLoan(userId, key, data);
      res.json(loan);
    } catch (error) {
      const status = error instanceof IdempotencyConflictError ? 409 : 400;
      res.status(status).json({ message: error instanceof Error ? error.message : "Invalid loan" });
    }
  });
}
