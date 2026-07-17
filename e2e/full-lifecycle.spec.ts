import { expect, test } from "@playwright/test";

test("one stateful workflow covers the complete lender and borrower lifecycle", async ({ page }) => {
  test.setTimeout(90_000);
  const quote = { amount: 100000, annualRatePercent: "20", termMonths: 12, frequency: "monthly", regularPayment: 10000, paymentCount: 12, totalRepayment: 120000, totalInterest: 20000, firstPaymentDate: "2026-08-17", lastPaymentDate: "2027-07-17", schedule: [{ id: "schedule-1", index: 0, date: "2026-08-17", amount: 10000, principal: 8500, principalPart: 8500, interest: 1500, interestPart: 1500, remaining: 91500, remainingAfter: 91500, status: "upcoming" }] };
  const loan: any = { id: "loan-1", borrowerName: "Петров Пётр Петрович", borrowerContact: "+79991112233", amount: 100000, remainingAmount: 100000, ratePercent: "20", monthlyPayment: 10000, totalRepayment: 120000, termMonths: 12, frequency: "monthly", status: "draft", loanVersion: { id: "version-1" }, schedule: quote.schedule, documents: [{ id: "document-1", title: "Условия займа", version: "1", content: "Тестовые условия" }], disbursements: [] };
  const requests: any[] = [];
  const confirmedStrategies: Array<string | undefined> = [];

  await page.route("**/api/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const method = request.method();
    if (path === "/api/auth/user") return route.fulfill({ json: { id: "user-1", firstName: "Иван" } });
    if (path === "/api/my-profile") return route.fulfill({ json: { id: "profile-1", name: "Иванов Иван", phone: "+79990000000", paymentMethod: "СБП" } });
    if (path === "/api/dashboard/lender") return route.fulfill({ json: { requiredActions: [], upcomingPayments: [], activeLoans: [loan], summary: { totalOutstanding: loan.remainingAmount, activeCount: loan.status === "closed" ? 0 : 1, overdueCount: 0 } } });
    if (path === "/api/loan-quotes") return route.fulfill({ json: quote });
    if (path === "/api/loans" && method === "POST") { loan.status = "draft"; return route.fulfill({ status: 201, json: { id: loan.id } }); }
    if (path === "/api/loans/loan-1/invitations") { loan.status = "invitation_sent"; return route.fulfill({ status: 201, json: { token: "safe-token", shortCode: "123456", expiresAt: "2026-07-20T00:00:00Z" } }); }
    if (path === "/api/invitations/safe-token" && method === "GET") return route.fulfill({ json: { loan } });
    if (path === "/api/invitations/safe-token/view") return route.fulfill({ json: { success: true } });
    if (path === "/api/invitations/safe-token/accept") { loan.status = "terms_confirmed"; return route.fulfill({ json: { status: loan.status } }); }
    if (path === "/api/dashboard/borrower/loan-1") return route.fulfill({ json: { requiredActions: [], upcomingPayments: loan.schedule, activeLoans: [loan], summary: { totalOutstanding: loan.remainingAmount, activeCount: loan.status === "closed" ? 0 : 1, overdueCount: 0 } } });
    if (path === "/api/loans/loan-1" && method === "GET") return route.fulfill({ json: loan });
    if (path === "/api/loans/loan-1/timeline") return route.fulfill({ json: [] });
    if (path === "/api/loans/loan-1/disbursements") { loan.status = "awaiting_receipt_confirmation"; loan.disbursements = [{ id: "disbursement-1", amount: loan.amount, method: "СБП", receiptConfirmedAt: null }]; return route.fulfill({ status: 201, json: loan.disbursements[0] }); }
    if (path === "/api/loans/loan-1/disbursements/disbursement-1/confirm-receipt") { loan.status = "active"; loan.disbursements[0].receiptConfirmedAt = new Date().toISOString(); return route.fulfill({ json: { status: loan.status } }); }
    if (path === "/api/loans/loan-1/payment-requests" && method === "POST") { const body = request.postDataJSON(); const payment = { id: `payment-${requests.length + 1}`, amount: body.amount, status: "pending" }; requests.push(payment); return route.fulfill({ status: 201, json: payment }); }
    if (path === "/api/payment-requests/loan-1") return route.fulfill({ json: requests });
    const paymentMatch = path.match(/^\/api\/payment-requests\/(payment-\d+)\/(preview|confirm)$/);
    if (paymentMatch) {
      const payment = requests.find((item) => item.id === paymentMatch[1]);
      const body = request.postDataJSON();
      if (paymentMatch[2] === "preview") return route.fulfill({ json: { oldTerm: 12, newTerm: body.strategy === "reduce_term" ? 9 : 12, oldRegularPayment: 10000, newRegularPayment: body.strategy === "reduce_payment" ? 7000 : 10000, interestSavings: 2000, schedule: loan.schedule } });
      payment.status = "confirmed";
      loan.remainingAmount = Math.max(0, loan.remainingAmount - body.amountMinor);
      confirmedStrategies.push(body.strategy);
      return route.fulfill({ json: { remainingPrincipal: loan.remainingAmount } });
    }
    if (path === "/api/loans/loan-1/close") { loan.status = "closed"; return route.fulfill({ json: { status: loan.status } }); }
    return route.fulfill({ status: 404, json: { message: `fixture missing: ${method} ${path}` } });
  });

  await page.goto("/login");
  await expect(page).toHaveURL(/\/master\/dashboard/);
  await page.goto("/master/profile");
  await expect(page.getByRole("heading", { name: "Основные данные" })).toBeVisible();
  await page.goto("/master/create-loan");
  await page.getByLabel("ФИО заёмщика").fill(loan.borrowerName);
  await page.getByLabel("Телефон заёмщика").fill(loan.borrowerContact);
  await page.getByRole("button", { name: "Продолжить" }).click();
  await page.getByLabel("Сумма займа").fill("100000");
  await page.getByRole("button", { name: "Рассчитать займ" }).click();
  await page.getByRole("button", { name: "Посмотреть график платежей" }).click();
  await page.getByRole("button", { name: "Проверить условия" }).click();
  await page.getByLabel(/я проверил данные сторон/i).check();
  await page.getByRole("button", { name: "Создать приглашение" }).click();
  await expect(page.getByText(/резервный код: 123456/i)).toBeVisible();

  await page.goto("/invite/safe-token");
  await page.getByRole("button", { name: "Посмотреть график" }).click();
  await page.getByRole("button", { name: "К документам" }).click();
  await page.getByText(/я прочитал.*принимаю/i).click();
  await page.getByRole("button", { name: "Подтверждение" }).click();
  await page.getByLabel("Паспортные данные").fill("45 00 123456");
  await page.getByLabel("Адрес проживания").fill("Москва");
  await page.getByRole("button", { name: "Подтвердить условия" }).click();
  await expect(page).toHaveURL(/\/borrower\/overview/);
  await expect.poll(() => loan.status).toBe("terms_confirmed");

  await page.goto("/master/loan/loan-1");
  await page.getByRole("button", { name: /Зафиксировать выдачу/ }).click();
  await expect.poll(() => loan.status).toBe("awaiting_receipt_confirmation");
  await page.goto("/borrower/overview");
  await page.getByRole("button", { name: "Деньги получены" }).click();
  await expect.poll(() => loan.status).toBe("active");

  const reportAndConfirm = async (amount: number, strategy?: "reduce-term" | "reduce-payment") => {
    await page.goto("/borrower/payments");
    await page.getByPlaceholder("Сумма, ₽").fill(String(amount));
    await page.getByRole("button", { name: "Сообщить о платеже" }).click();
    const payment = requests.at(-1);
    await page.goto("/master/loan/loan-1");
    await page.getByTestId(`button-confirm-${payment.id}`).click();
    if (strategy) {
      await page.getByTestId(`button-strategy-${strategy}`).click();
      await page.getByRole("button", { name: "Подтвердить платёж и новый график" }).click();
    }
    await expect.poll(() => payment.status).toBe("confirmed");
  };

  await reportAndConfirm(10000);
  await reportAndConfirm(20000, "reduce-term");
  await reportAndConfirm(70000, "reduce-payment");
  expect(confirmedStrategies).toEqual([undefined, "reduce_term", "reduce_payment"]);
  expect(loan.remainingAmount).toBe(0);
  await page.goto("/master/loan/loan-1");
  await page.getByRole("button", { name: "Подтвердить закрытие займа" }).click();
  await expect.poll(() => loan.status).toBe("closed");
  await expect(page.getByText("Заём закрыт")).toBeVisible();
});
