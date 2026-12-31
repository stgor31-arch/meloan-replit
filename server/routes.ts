import type { Express, Request } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { z } from "zod";
import { planInterests, pushSubscriptions } from "@shared/schema";
import { setupAuth, registerAuthRoutes, isAuthenticated } from "./replit_integrations/auth";
import { db } from "./db";
import { eq } from "drizzle-orm";
import { notifyBorrowerPaymentConfirmed, notifyLenderPaymentRequest, startPaymentReminders } from "./pushNotifications";
import { verifyTelegramAuth, checkAuthDate, upsertTelegramUser } from "./telegramAuth";
import { registerOAuthProviderRoutes, loginWithRegeneratedSession } from "./oauthProviders";
import { registerDocumentRoutes } from "./routes/documents";
import { documentRepository } from "./repositories/document-repository";
import { registerProfileRoutes } from "./routes/profile";
import { registerAccountRoutes } from "./routes/account";
import { accountRepository } from "./repositories/account-repository";
import { registerLoanQuoteRoutes } from "./routes/loan-quotes";
import { registerDemoLoanRoutes } from "./routes/demo-loan";
import { registerLoanRoutes } from "./routes/loans";
import { LoanService } from "./services/loan-service";
import {
  idempotencyRepository,
  loanCreationRepository,
  loanDraftRepository,
} from "./repositories/loan-command-repository";
import { registerInvitationRoutes } from "./routes/invitations";
import { registerBorrowerDeviceRoutes } from "./routes/borrower-devices";
import { registerAccountAccessRoutes } from "./routes/account-access";
import { accountAccessRepository } from "./repositories/account-access-repository";
import { makeAccountEmailSender } from "./services/account-email-sender";
import { borrowerDeviceRepository } from "./repositories/borrower-device-repository";
import { invitationRepository } from "./repositories/invitation-repository";
import {
  grantBorrowerAccess,
  promoteBorrowerAccess,
} from "./domain/borrower-session";
import { hasActiveBorrowerAccess } from "./middleware/borrower-access";
import { createDatabaseRateLimiter } from "./middleware/db-rate-limit";
import { acceptanceRepository } from "./repositories/acceptance-repository";
import { registerAcceptanceRoutes } from "./routes/acceptance";
import { registerDashboardRoutes } from "./routes/dashboard";
import { registerPaymentRoutes } from "./routes/payments";
import { paymentRepository } from "./repositories/payment-repository";
import { PaymentService } from "./services/payment-service";
import { registerAuditRoutes } from "./routes/audit";
import { AuditService } from "./domain/audit";
import { ClosureService } from "./services/closure-service";
import { auditRepository, closureRepository, overdueRepository } from "./repositories/lifecycle-repository";
import { startOverdueProjectionJob } from "./services/overdue-service";
import { registerNotificationRoutes } from "./routes/notifications";
import { registerPlanRoutes } from "./routes/plans";
import { requireSameOriginForSessionMutation } from "./middleware/authorization";

const rateLoanBodySchema = z.object({
  type: z.enum(["borrower", "lender"]),
  stars: z.number().int().min(1).max(5),
});

const pushSubscribeSchema = z.object({
  endpoint: z.string().url(),
  keys: z.object({
    p256dh: z.string().min(1),
    auth: z.string().min(1),
  }),
  type: z.enum(["lender", "borrower"]),
  phone: z.string().optional(),
});

const telegramAuthSchema = z.object({
  id: z.number(),
  first_name: z.string().optional(),
  last_name: z.string().optional(),
  username: z.string().optional(),
  photo_url: z.string().optional(),
  auth_date: z.number(),
  hash: z.string(),
});

function getUserId(req: any): string {
  if (req.user?.claims?.sub) {
    return req.user.claims.sub;
  }
  if (req.user?.userId) {
    return req.user.userId;
  }
  throw new Error("No user ID found");
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  const isLenderLoanOwner = async (req: any, loanId: string) => {
    if (!req.isAuthenticated?.()) return false;
    const loan = await storage.getLoan(loanId);
    if (!loan?.lenderProfileId) return false;
    const profile = await storage.getLenderProfile(loan.lenderProfileId);
    return profile?.userId === getUserId(req);
  };
  const hasBorrowerPhoneAccess = async (req: any, phone: string) => {
    const normalizedPhone = phone.replace(/\D/g, "").slice(-10);
    const grants = req.session?.borrowerAccess ?? [];
    for (const grant of grants) {
      if (
        await hasActiveBorrowerAccess(
          req,
          grant.loanId,
          invitationRepository,
        )
      ) {
        const loan = await storage.getLoan(grant.loanId);
        const contact = loan?.borrowerContact.replace(/\D/g, "").slice(-10);
        if (contact === normalizedPhone) return true;
      }
    }
    return false;
  };

  await setupAuth(app);
  app.use("/api", (_req,res,next)=>{res.setHeader("Cache-Control","no-store, private");next();});
  app.use("/api", requireSameOriginForSessionMutation);
  registerAuthRoutes(app);
  registerOAuthProviderRoutes(app);
  registerAccountAccessRoutes(app,{
    repository:accountAccessRepository,
    origin:new URL(process.env.PUBLIC_APP_URL||"http://localhost:5000").origin,
    pepper:process.env.SESSION_SECRET!,
    emailSender:makeAccountEmailSender(),
    passkeysEnabled:process.env.ACCOUNT_PASSKEYS_ENABLED==="true",
    requestLimiter:createDatabaseRateLimiter({limit:5,windowMs:15*60_000}),
    rateLimiter:createDatabaseRateLimiter({limit:20,windowMs:15*60_000}),
    getUserId:req=>req.isAuthenticated?.()?getUserId(req):null,
    login:(req,userId,provider)=>new Promise<void>((resolve,reject)=>{
      loginWithRegeneratedSession(req,{userId,authProvider:provider},error=>{
        if(error)return reject(error);
        (req.session as any).accountAuthAt=Date.now();
        req.session.save(e=>e?reject(e):resolve());
      });
    }),
  });
  registerPlanRoutes(app, {
    repository: {
      async recordInterest(userId, planCode) {
        const [row] = await db.insert(planInterests).values({ userId, planCode }).onConflictDoNothing().returning();
        return row ?? { userId, planCode };
      },
    },
    requireAuth: isAuthenticated,
    getUserId,
    getActiveLoanCount: async (userId) => {
      const profile = await storage.getLenderProfileByUserId(userId);
      if (!profile) return 0;
      const userLoans = await storage.getLoansByLender(profile.id);
      return userLoans.filter((loan) => !["closed", "cancelled", "rejected"].includes(loan.status)).length;
    },
  });
  registerNotificationRoutes(app, async (req: any) => {
    if (req.isAuthenticated?.()) return { type: "lender", id: getUserId(req) };
    const loanIds: string[] = [];
    let borrowerId: string | null = null;
    for (const grant of req.session?.borrowerAccess ?? []) {
      if (await hasActiveBorrowerAccess(req, grant.loanId, invitationRepository)) {
        const loan = await storage.getLoan(grant.loanId);
        const digits = loan?.borrowerContact.replace(/\D/g, "");
        if (digits) {
          const normalized = digits.slice(-10);
          if (borrowerId && borrowerId !== normalized) continue;
          borrowerId = normalized;
          loanIds.push(grant.loanId);
        }
      }
    }
    return borrowerId ? { type: "borrower", id: borrowerId, loanIds } : null;
  });
  registerDocumentRoutes(app, {
    repository: documentRepository,
    requireAuth: isAuthenticated,
  });
  registerProfileRoutes(app, {
    repository: {
      findByUserId: (userId) => storage.getLenderProfileByUserId(userId),
      findById: (id) => storage.getLenderProfile(id),
      create: (input) => storage.createLenderProfile(input as any),
      update: (id, patch) => storage.updateLenderProfile(id, patch as any),
    },
    requireAuth: isAuthenticated,
    getUserId,
  });
  registerAccountRoutes(app, {
    repository: accountRepository,
    requireAuth: isAuthenticated,
    getUserId,
  });
  registerLoanQuoteRoutes(app);
  registerDemoLoanRoutes(app);
  registerLoanRoutes(app, {
    service: new LoanService({
      draftRepository: loanDraftRepository,
      loanRepository: loanCreationRepository,
      idempotencyRepository,
    }),
    requireAuth: isAuthenticated,
    getUserId,
    verifyLenderProfile: async (userId, lenderProfileId) => {
      const profile = await storage.getLenderProfile(lenderProfileId);
      return profile?.userId === userId;
    },
  });
  const rememberedDevicesEnabled = process.env.BORROWER_DEVICE_AUTH_ENABLED === "true";
  const borrowerOrigin = process.env.PUBLIC_APP_URL || "http://localhost:5000";
  if (rememberedDevicesEnabled && process.env.NODE_ENV === "production" && borrowerOrigin !== "https://meloan.ru") throw new Error("Explicit HTTPS origin required for borrower devices");
  registerBorrowerDeviceRoutes(app, {
    enabled: rememberedDevicesEnabled,
    repository: borrowerDeviceRepository,
    origin: new URL(borrowerOrigin).origin,
    secureCookies: process.env.NODE_ENV === "production" || new URL(borrowerOrigin).protocol === "https:",
    pepper: process.env.SESSION_SECRET!,
    rateLimiter: createDatabaseRateLimiter({limit: 20,windowMs:15*60_000}),
    validateLoan:async loanId => {
      const loan=await storage.getLoan(loanId);
      return !!loan && ["terms_confirmed","awaiting_disbursement","awaiting_receipt_confirmation","active","overdue","closed"].includes(loan.status);
    },
  });
  registerInvitationRoutes(app, {
    rememberedDevicesEnabled,
    repository: invitationRepository,
    requireAuth: isAuthenticated,
    getUserId,
    verifyLoanOwner: async (userId, loanId) => {
      const loan = await storage.getLoan(loanId);
      if (!loan?.lenderProfileId) return false;
      const profile = await storage.getLenderProfile(loan.lenderProfileId);
      return profile?.userId === userId;
    },
    shortCodePepper:
      process.env.INVITATION_CODE_PEPPER ||
      process.env.SESSION_SECRET ||
      "development-only-invitation-pepper",
    grantBorrowerAccess: (req, loanId, invitationId) =>
      grantBorrowerAccess(req as any, loanId, invitationId),
    promoteBorrowerAccess: (req, loanId) =>
      promoteBorrowerAccess(req as any, loanId),
    lookupRateLimiter: createDatabaseRateLimiter({
      limit: 5,
      windowMs: 15 * 60_000,
    }),
  });
  registerAcceptanceRoutes(app, {
    repository: acceptanceRepository,
    invitations: invitationRepository,
    requireAuth: isAuthenticated,
    getUserId,
    getBorrowerId: (req: any) => req.sessionID,
    verifyLoanOwner: async (userId, loanId) => {
      const loan = await storage.getLoan(loanId);
      if (!loan?.lenderProfileId) return false;
      const profile = await storage.getLenderProfile(loan.lenderProfileId);
      return profile?.userId === userId;
    },
    hasBorrowerAccess: (req, loanId) =>
      hasActiveBorrowerAccess(req, loanId, invitationRepository),
    promoteBorrowerAccess: (req, loanId) =>
      promoteBorrowerAccess(req as any, loanId),
  });
  registerDashboardRoutes(app, {
    requireAuth: isAuthenticated,
    getUserId,
    getLenderLoans: async (userId) => {
      const profile = await storage.getLenderProfileByUserId(userId);
      return profile ? storage.getLoansByLender(profile.id) : [];
    },
    getBorrowerLoan: (accessToken) => storage.getLoan(accessToken),
    hasBorrowerAccess: (req, loanId) =>
      hasActiveBorrowerAccess(req, loanId, invitationRepository),
  });
  registerPaymentRoutes(app, {
    service: new PaymentService(paymentRepository),
    repository: paymentRepository,
    requireAuth: isAuthenticated,
    getUserId,
    verifyLoanOwner: async (userId, loanId) => {
      const loan = await storage.getLoan(loanId);
      if (!loan?.lenderProfileId) return false;
      const profile = await storage.getLenderProfile(loan.lenderProfileId);
      return profile?.userId === userId;
    },
    hasBorrowerAccess: (req, loanId) => hasActiveBorrowerAccess(req, loanId, invitationRepository),
    getRequestLoanId: async (requestId) => {
      try { return (await paymentRepository.getContext(requestId)).request.loanId; }
      catch { return undefined; }
    },
    onReported: (loanId, amount) => { void notifyLenderPaymentRequest(loanId, amount); },
    onConfirmed: (loanId, amount) => { void notifyBorrowerPaymentConfirmed(loanId, amount); },
  });
  registerAuditRoutes(app, {
    audit: new AuditService(auditRepository),
    closure: new ClosureService(closureRepository),
    requireAuth: isAuthenticated,
    getUserId,
    verifyLoanOwner: async (userId, loanId) => {
      const loan = await storage.getLoan(loanId);
      if (!loan?.lenderProfileId) return false;
      const profile = await storage.getLenderProfile(loan.lenderProfileId);
      return profile?.userId === userId;
    },
    hasBorrowerAccess: (req, loanId) => hasActiveBorrowerAccess(req, loanId, invitationRepository),
  });

  startPaymentReminders();
  startOverdueProjectionJob(overdueRepository);

  app.get("/api/telegram-bot-info", (_req, res) => {
    const token = process.env.TELEGRAM_BOT_TOKEN || "";
    const botId = token.split(":")[0] || "";
    res.json({
      username: process.env.TELEGRAM_BOT_USERNAME || "",
      botId,
    });
  });

  app.post("/api/auth/telegram", (req: any, res) => {
    try {
      const data = telegramAuthSchema.parse(req.body);
      const botToken = process.env.TELEGRAM_BOT_TOKEN;

      if (!botToken) {
        return res.status(500).json({ message: "Telegram auth not configured" });
      }

      if (!verifyTelegramAuth(data, botToken)) {
        return res.status(401).json({ message: "Invalid Telegram auth data" });
      }

      if (!checkAuthDate(data.auth_date)) {
        return res.status(401).json({ message: "Auth data expired" });
      }

      upsertTelegramUser(data).then((user) => {
        loginWithRegeneratedSession(req, { userId: user.id, authProvider: "telegram" }, (err: any) => {
          if (err) {
            return res.status(500).json({ message: "Session creation failed" });
          }
          res.json({
            id: user.id,
            firstName: data.first_name || null,
            lastName: data.last_name || null,
            profileImageUrl: data.photo_url || null,
          });
        });
      }).catch(() => {
        console.error("Telegram auth failed");
        res.status(500).json({ message: "Auth failed" });
      });
    } catch {
      res.status(400).json({ message: "Invalid Telegram authentication" });
    }
  });

  app.get("/api/vapid-public-key", (_req, res) => {
    res.json({ key: process.env.VAPID_PUBLIC_KEY || "" });
  });

  app.post("/api/push/subscribe", async (req: any, res) => {
    try {
      const parsed = pushSubscribeSchema.parse(req.body);

      if (parsed.type === "lender") {
        if (!req.isAuthenticated || !req.isAuthenticated()) {
          return res.status(401).json({ message: "Unauthorized" });
        }
        const userId = getUserId(req);
        await db.insert(pushSubscriptions).values({
          endpoint: parsed.endpoint,
          p256dh: parsed.keys.p256dh,
          auth: parsed.keys.auth,
          type: "lender",
          userId: userId,
          phone: null,
        }).onConflictDoUpdate({
          target: pushSubscriptions.endpoint,
          set: {
            p256dh: parsed.keys.p256dh,
            auth: parsed.keys.auth,
            type: "lender",
            userId: userId,
          },
        });
      } else {
        if (!parsed.phone) {
          return res.status(400).json({ message: "Phone required for borrower subscription" });
        }
        const phoneDigits = parsed.phone.replace(/\D/g, "");
        const normalizedPhone = phoneDigits.length >= 10 ? phoneDigits.slice(-10) : phoneDigits;
        if (!(await hasBorrowerPhoneAccess(req, parsed.phone))) {
          return res.status(403).json({ message: "Invitation required" });
        }
        await db.insert(pushSubscriptions).values({
          endpoint: parsed.endpoint,
          p256dh: parsed.keys.p256dh,
          auth: parsed.keys.auth,
          type: "borrower",
          userId: null,
          phone: normalizedPhone,
        }).onConflictDoUpdate({
          target: pushSubscriptions.endpoint,
          set: {
            p256dh: parsed.keys.p256dh,
            auth: parsed.keys.auth,
            type: "borrower",
            phone: normalizedPhone,
          },
        });
      }

      res.json({ success: true });
    } catch {
      console.error("Push subscribe failed");
      res.status(400).json({ message: "Unable to update push subscription" });
    }
  });

  app.post("/api/push/unsubscribe", async (req: any, res) => {
    try {
      const { endpoint } = req.body;
      if (!endpoint) return res.json({ success: true });

      const [existing] = await db.select().from(pushSubscriptions).where(eq(pushSubscriptions.endpoint, endpoint));
      if (existing) {
        if (existing.type === "lender" && req.isAuthenticated && req.isAuthenticated()) {
          if (existing.userId === getUserId(req)) {
            await db.delete(pushSubscriptions).where(eq(pushSubscriptions.endpoint, endpoint));
          }
        } else if (existing.type === "borrower") {
          if (
            !existing.phone ||
            !(await hasBorrowerPhoneAccess(req, existing.phone))
          ) {
            return res.status(403).json({ message: "Invitation required" });
          }
          await db.delete(pushSubscriptions).where(eq(pushSubscriptions.endpoint, endpoint));
        }
      }
      res.json({ success: true });
    } catch {
      console.error("Push unsubscribe failed");
      res.status(400).json({ message: "Unable to update push subscription" });
    }
  });

  app.get("/api/loans", isAuthenticated, async (req: any, res) => {
    const userId = getUserId(req);
    const profile = await storage.getLenderProfileByUserId(userId);
    if (!profile) return res.json([]);
    const result = await storage.getLoansByLender(profile.id);
    res.json(result);
  });

  app.get("/api/loans/:id", async (req: any, res) => {
    const loan = await storage.getLoan(req.params.id);
    if (!loan) return res.status(404).json({ message: "Not found" });
    const lenderAllowed = await isLenderLoanOwner(req, loan.id);
    const borrowerAllowed = await hasActiveBorrowerAccess(
      req,
      loan.id,
      invitationRepository,
    );
    if (!lenderAllowed && !borrowerAllowed) {
      return res.status(404).json({ message: "Not found" });
    }
    const disbursements = await storage.getDisbursementsByLoan(loan.id);
    res.json({ ...loan, disbursements });
  });

  app.post("/api/loans/:id/accept", (_req, res) => {
    res.status(410).json({ message: "Use the versioned invitation acceptance flow" });
  });

  app.post("/api/loans/:id/rate", async (req: any, res) => {
    try {
      const parsed = rateLoanBodySchema.parse(req.body);
      const allowed =
        parsed.type === "lender"
          ? await hasActiveBorrowerAccess(
              req,
              req.params.id,
              invitationRepository,
            )
          : await isLenderLoanOwner(req, req.params.id);
      if (!allowed) return res.status(403).json({ message: "Forbidden" });
      const loan = await storage.rateLoan(req.params.id, parsed.type, parsed.stars);
      if (!loan) return res.status(404).json({ message: "Not found" });
      res.json(loan);
    } catch {
      console.error("Rate loan failed");
      res.status(400).json({ message: "Unable to save rating" });
    }
  });

  app.get("/api/payment-requests/:loanId", async (req: any, res) => {
    const allowed =
      (await hasActiveBorrowerAccess(
        req,
        req.params.loanId,
        invitationRepository,
      )) || (await isLenderLoanOwner(req, req.params.loanId));
    if (!allowed) return res.status(403).json({ message: "Forbidden" });
    const requests = await storage.getPaymentRequestsByLoan(req.params.loanId);
    res.json(requests);
  });

  return httpServer;
}
