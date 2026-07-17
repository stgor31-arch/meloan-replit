import type { Express, RequestHandler } from "express";

type DashboardLoan = {
  id: string;
  borrowerName: string;
  amount: number;
  remainingAmount: number;
  status: string;
  schedule: Array<{ id: string; status: string; date: string; amount: number }>;
};

interface DashboardDependencies {
  requireAuth: RequestHandler;
  getUserId(req: unknown): string;
  getLenderLoans(userId: string): Promise<DashboardLoan[]>;
  getBorrowerLoan(accessToken: string): Promise<DashboardLoan | undefined>;
  hasBorrowerAccess(req: unknown, loanId: string): Promise<boolean>;
}

export interface DashboardAction {
  id: string;
  loanId: string;
  kind: "overdue" | "confirmation" | "upcoming";
  title: string;
  description: string;
  href: string;
  priority: number;
  dueDate?: string;
}

function actionForLoan(loan: DashboardLoan, perspective: "lender" | "borrower"): DashboardAction | undefined {
  if (loan.status === "overdue") {
    return { id: `overdue:${loan.id}`, loanId: loan.id, kind: "overdue", title: "Есть просроченный платёж", description: `${loan.borrowerName}: проверьте просрочку и свяжитесь со второй стороной`, href: perspective === "lender" ? `/master/loan/${loan.id}` : "/borrower/payments", priority: 0 };
  }
  const confirmationStatuses = perspective === "lender"
    ? ["terms_confirmed", "awaiting_disbursement"]
    : ["awaiting_receipt_confirmation"];
  if (confirmationStatuses.includes(loan.status)) {
    return { id: `confirmation:${loan.id}`, loanId: loan.id, kind: "confirmation", title: perspective === "lender" ? "Зафиксируйте выдачу денег" : "Подтвердите получение денег", description: perspective === "lender" ? `${loan.borrowerName} подтвердил условия` : "Кредитор отметил перевод средств", href: perspective === "lender" ? `/master/loan/${loan.id}` : "/borrower/overview", priority: 1 };
  }
  const next = loan.schedule
    .filter((item) => item.status === "upcoming")
    .sort((a, b) => a.date.localeCompare(b.date))[0];
  if (!next) return undefined;
  return { id: `upcoming:${loan.id}:${next.id}`, loanId: loan.id, kind: "upcoming", title: "Ближайший платёж", description: `${next.amount.toLocaleString("ru-RU")} ₽ · ${new Date(next.date).toLocaleDateString("ru-RU")}`, href: perspective === "lender" ? `/master/loan/${loan.id}` : "/borrower/payments", priority: 2, dueDate: next.date };
}

export function buildDashboardProjection(loans: DashboardLoan[], perspective: "lender" | "borrower") {
  const requiredActions = loans
    .map((loan) => actionForLoan(loan, perspective))
    .filter((item): item is DashboardAction => Boolean(item))
    .sort((a, b) => a.priority - b.priority || (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999"));
  const upcomingPayments = loans.flatMap((loan) => loan.schedule
    .filter((item) => item.status === "upcoming")
    .map((item) => ({ ...item, loanId: loan.id, borrowerName: loan.borrowerName })))
    .sort((a, b) => a.date.localeCompare(b.date));
  const activeLoans = loans.filter((loan) => !["closed", "cancelled", "rejected"].includes(loan.status));
  return {
    requiredActions,
    upcomingPayments,
    activeLoans,
    summary: {
      totalOutstanding: activeLoans.reduce((sum, loan) => sum + loan.remainingAmount, 0),
      activeCount: activeLoans.length,
      overdueCount: loans.filter((loan) => loan.status === "overdue").length,
    },
  };
}

export function registerDashboardRoutes(app: Express, dependencies: DashboardDependencies): void {
  app.get("/api/dashboard/lender", dependencies.requireAuth, async (req, res) => {
    const loans = await dependencies.getLenderLoans(dependencies.getUserId(req));
    res.json(buildDashboardProjection(loans, "lender"));
  });

  app.get("/api/dashboard/borrower/:accessToken", async (req, res) => {
    const loan = await dependencies.getBorrowerLoan(req.params.accessToken);
    if (!loan) return res.status(404).json({ message: "Not found" });
    if (!(await dependencies.hasBorrowerAccess(req, loan.id))) {
      return res.status(403).json({ message: "Borrower access required" });
    }
    res.json(buildDashboardProjection([loan], "borrower"));
  });
}
