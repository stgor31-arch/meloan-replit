import { expect, test } from "@playwright/test";

const loan = { id: "loan-1", borrowerName: "Петров Пётр", amount: 100000, ratePercent: "20", termMonths: 12, totalRepayment: 111156, remainingAmount: 100000, status: "terms_confirmed", loanVersion: { id: "version-1" }, schedule: [{ id: "s1", date: "2026-08-17", amount: 9263, status: "upcoming" }], documents: [{ id: "doc-1", title: "Условия займа", version: "1", content: "Тестовые условия" }] };

test("borrower reads all steps before accepting invitation", async ({ page }) => {
  await page.route("**/api/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/invitations/safe-token" && route.request().method() === "GET") return route.fulfill({ json: { loan } });
    if (path === "/api/invitations/safe-token/view") return route.fulfill({ json: { success: true } });
    if (path === "/api/invitations/safe-token/accept") return route.fulfill({ json: { status: "terms_confirmed" } });
    if (path === "/api/dashboard/borrower/loan-1") return route.fulfill({ json: { requiredActions: [], upcomingPayments: loan.schedule, activeLoans: [loan], summary: { totalOutstanding: 100000, activeCount: 1, overdueCount: 0 } } });
    if (path === "/api/loans/loan-1") return route.fulfill({ json: loan });
    if (path === "/api/loans/loan-1/timeline") return route.fulfill({ json: [] });
    return route.fulfill({ status: 404, json: { message: "fixture missing" } });
  });
  await page.goto("/invite/safe-token");
  await expect(page.getByRole("heading", { name: "Условия займа" })).toBeVisible();
  await page.getByRole("button", { name: "Посмотреть график" }).click();
  await page.getByRole("button", { name: "К документам" }).click();
  await page.getByText(/я прочитал.*принимаю/i).click();
  await page.getByRole("button", { name: "Подтверждение" }).click();
  await page.getByLabel("Паспортные данные").fill("45 00 123456");
  await page.getByLabel("Адрес проживания").fill("Москва");
  await page.getByRole("button", { name: "Подтвердить условия" }).click();
  await expect(page).toHaveURL(/\/borrower\/overview/);
  await expect(page.getByRole("heading", { name: "Мой займ" })).toBeVisible();
});

test("borrower confirms receipt after lender records disbursement", async ({ page }) => {
  const receiptPayloads: unknown[] = [];
  const awaitingReceiptLoan = {
    ...loan,
    status: "awaiting_receipt_confirmation",
    disbursements: [{
      id: "disbursement-1",
      amount: 100000,
      method: "СБП",
      reference: "operation-42",
      receiptConfirmedAt: null,
    }],
  };

  await page.route("**/api/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/dashboard/borrower/loan-1") return route.fulfill({ json: { requiredActions: [], upcomingPayments: loan.schedule, activeLoans: [awaitingReceiptLoan], summary: { totalOutstanding: 100000, activeCount: 1, overdueCount: 0 } } });
    if (path === "/api/loans/loan-1") return route.fulfill({ json: awaitingReceiptLoan });
    if (path === "/api/loans/loan-1/timeline") return route.fulfill({ json: [] });
    if (path === "/api/loans/loan-1/disbursements/disbursement-1/confirm-receipt") {
      receiptPayloads.push(route.request().postDataJSON());
      return route.fulfill({ json: { status: "active" } });
    }
    return route.fulfill({ status: 404, json: { message: "fixture missing" } });
  });

  await page.addInitScript(() => {
    localStorage.setItem("meloan-storage-v9", JSON.stringify({ state: { currentBorrowerLoanId: "loan-1", currentUserType: "borrower" }, version: 0 }));
  });
  await page.goto("/borrower/overview");
  await expect(page.getByRole("heading", { name: "Подтвердите получение денег" })).toBeVisible();
  await page.getByRole("button", { name: "Деньги получены" }).click();
  await expect.poll(() => receiptPayloads.length).toBe(1);
});
