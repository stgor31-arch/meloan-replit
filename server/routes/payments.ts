import type { Express, RequestHandler } from "express";
import { z } from "zod";
import type { PaymentRepository } from "../services/payment-service";
import { PaymentService } from "../services/payment-service";

interface Dependencies {
  service: PaymentService;
  repository: PaymentRepository;
  requireAuth: RequestHandler;
  getUserId(req: unknown): string;
  verifyLoanOwner(userId: string, loanId: string): Promise<boolean>;
  hasBorrowerAccess(req: unknown, loanId: string): Promise<boolean>;
  getRequestLoanId(requestId: string): Promise<string | undefined>;
  onReported?(loanId: string, amount: number): void;
  onConfirmed?(loanId: string, amount: number): void;
}
const strategy = z.enum(["reduce_term", "reduce_payment"]);
const previewSchema = z.object({ amountMinor: z.number().int().positive(), paidAt: z.string().date(), strategy: strategy.optional() });
const createSchema = z.object({ amount: z.number().int().positive(), reportedAt: z.coerce.date(), paymentMethod: z.string().min(1).max(100), comment: z.string().max(2000).optional(), evidenceUrl: z.string().url().optional() });
const reasonSchema = z.object({ reason: z.string().trim().min(1).max(2000) });

export function registerPaymentRoutes(app: Express, d: Dependencies): void {
  app.post("/api/loans/:id/payment-requests", async (req, res) => {
    try {
      if (!(await d.hasBorrowerAccess(req, req.params.id))) return res.status(403).json({ message: "Borrower access required" });
      const input = createSchema.parse(req.body);
      const result = await d.repository.createRequest({ loanId: req.params.id, timestamp: input.reportedAt.toISOString(), ...input });
      d.onReported?.(req.params.id, input.amount);
      res.status(201).json(result);
    } catch { res.status(400).json({ message: "Unable to report payment" }); }
  });
  const lenderAllowed = async (req: any, requestId: string) => {
    const loanId = await d.getRequestLoanId(requestId);
    return loanId && await d.verifyLoanOwner(d.getUserId(req), loanId);
  };
  app.post("/api/payment-requests/:id/preview", d.requireAuth, async (req: any, res) => {
    try { if (!(await lenderAllowed(req, req.params.id))) return res.status(403).json({ message: "Forbidden" }); const input = previewSchema.parse(req.body); res.json(await d.service.previewPaymentConfirmation({ requestId: req.params.id, ...input })); } catch { res.status(400).json({ message: "Unable to preview payment" }); }
  });
  app.post("/api/payment-requests/:id/confirm", d.requireAuth, async (req: any, res) => {
    try { if (!(await lenderAllowed(req, req.params.id))) return res.status(403).json({ message: "Forbidden" }); const input = previewSchema.parse(req.body); const result = await d.service.confirm({ requestId: req.params.id, ...input }); const loanId = await d.getRequestLoanId(req.params.id); if (loanId) d.onConfirmed?.(loanId, input.amountMinor); res.json(result); } catch { res.status(409).json({ message: "Unable to confirm payment" }); }
  });
  app.post("/api/payment-requests/:id/reject", d.requireAuth, async (req: any, res) => {
    try { if (!(await lenderAllowed(req, req.params.id))) return res.status(403).json({ message: "Forbidden" }); const { reason } = reasonSchema.parse(req.body); if (!(await d.repository.rejectRequest(req.params.id, reason))) return res.status(409).json({ message: "Already handled" }); res.json({ status: "rejected" }); } catch { res.status(400).json({ message: "Unable to reject payment" }); }
  });
  app.post("/api/payment-requests/:id/dispute", d.requireAuth, async (req: any, res) => {
    try { if (!(await lenderAllowed(req, req.params.id))) return res.status(403).json({ message: "Forbidden" }); const { reason } = reasonSchema.parse(req.body); if (!(await d.repository.disputeRequest(req.params.id, reason))) return res.status(409).json({ message: "Already handled" }); res.json({ status: "disputed" }); } catch { res.status(400).json({ message: "Unable to dispute payment" }); }
  });
}
