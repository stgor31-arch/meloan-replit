import type { Express, RequestHandler } from "express";
import { z } from "zod";

export const PLAN_CATALOG = [
  {
    code: "free", name: "Free", availability: "available", checkoutEnabled: false, indicativeActiveLoanLimit: 2,
    features: ["Базовый расчёт", "График платежей", "Расписка", "Учёт платежей", "Базовые уведомления"],
  },
  {
    code: "expert", name: "Expert", availability: "coming_soon", checkoutEnabled: false, indicativeActiveLoanLimit: 10,
    features: ["Расширенные документы", "Черновик претензии", "Экспорт истории", "Расширенные уведомления"],
  },
  {
    code: "pro", name: "PRO", availability: "coming_soon", checkoutEnabled: false, indicativeActiveLoanLimit: null,
    features: ["Аналитика", "Расширенный экспорт", "Дополнительные отчёты", "Приоритетная поддержка"],
  },
] as const;

export interface PlanInterestRepository {
  recordInterest(userId: string, planCode: "expert" | "pro"): Promise<unknown>;
}

interface Dependencies {
  repository: PlanInterestRepository;
  requireAuth: RequestHandler;
  getUserId(req: unknown): string;
  getActiveLoanCount(userId: string): Promise<number>;
}

const interestSchema = z.object({ planCode: z.enum(["expert", "pro"]) });

export function registerPlanRoutes(app: Express, dependencies: Dependencies) {
  app.get("/api/plans", (_req, res) => res.json(PLAN_CATALOG));

  app.get("/api/account/plan-usage", dependencies.requireAuth, async (req, res) => {
    res.json({
      currentPlan: "free",
      activeLoans: await dependencies.getActiveLoanCount(dependencies.getUserId(req)),
      indicativeLimit: 2,
      enforcementEnabled: false,
    });
  });

  app.post("/api/plans/interest", dependencies.requireAuth, async (req, res) => {
    const parsed = interestSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: "Unknown plan" });
    await dependencies.repository.recordInterest(dependencies.getUserId(req), parsed.data.planCode);
    res.status(202).json({ recorded: true, currentPlan: "free", planChanged: false });
  });
}
