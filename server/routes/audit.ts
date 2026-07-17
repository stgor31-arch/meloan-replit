import type { Express, RequestHandler } from "express";
import { z } from "zod";
import { AuditService } from "../domain/audit";
import { ClosureService } from "../services/closure-service";

interface Dependencies {
  audit: AuditService; closure: ClosureService; requireAuth: RequestHandler;
  getUserId(req: unknown): string;
  verifyLoanOwner(userId: string, loanId: string): Promise<boolean>;
  hasBorrowerAccess(req: unknown, loanId: string): Promise<boolean>;
}
const discrepancySchema = z.object({ reason: z.string().trim().min(1).max(2000) });
export function registerAuditRoutes(app: Express, d: Dependencies): void {
  const anyAccess = async (req: any, loanId: string) => {
    const borrower = await d.hasBorrowerAccess(req, loanId);
    if (borrower) return "borrower" as const;
    try { if (await d.verifyLoanOwner(d.getUserId(req), loanId)) return "lender" as const; } catch {}
    return undefined;
  };
  app.get("/api/loans/:id/timeline", async (req, res) => {
    if (!(await anyAccess(req, req.params.id))) return res.status(403).json({ message: "Forbidden" });
    res.json(await d.audit.timeline(req.params.id));
  });
  app.post("/api/loans/:id/close", d.requireAuth, async (req: any, res) => {
    try { const userId = d.getUserId(req); if (!(await d.verifyLoanOwner(userId, req.params.id))) return res.status(403).json({ message: "Forbidden" }); res.json(await d.closure.close(req.params.id, userId, new Date())); }
    catch { res.status(409).json({ message: "Loan cannot be closed" }); }
  });
  app.post("/api/loans/:id/report-discrepancy", async (req, res) => {
    try { const reporter = await anyAccess(req, req.params.id); if (!reporter) return res.status(403).json({ message: "Forbidden" }); const { reason } = discrepancySchema.parse(req.body); res.status(201).json(await d.closure.reportDiscrepancy(req.params.id, reporter, reason, new Date())); }
    catch { res.status(409).json({ message: "Discrepancy cannot be reported" }); }
  });
}
