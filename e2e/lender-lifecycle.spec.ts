import { expect, test } from "@playwright/test";

const quote = { amount: 100000, annualRatePercent: "20", termMonths: 12, frequency: "monthly", regularPayment: 9263, paymentCount: 12, totalRepayment: 111156, totalInterest: 11156, firstPaymentDate: "2026-08-17", lastPaymentDate: "2027-07-17", schedule: [{ index: 0, date: "2026-08-17", amount: 9263, principal: 7596, interest: 1667, remaining: 92404 }] };

test("lender reviews profile, quote and creates a secure invitation", async ({ page }) => {
  await page.route("**/api/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/auth/user") return route.fulfill({ json: { id: "user-1", firstName: "Иван" } });
    if (path === "/api/my-profile") return route.fulfill({ json: { id: "profile-1", name: "Иванов Иван", phone: "+79990000000", paymentMethod: "sbp" } });
    if (path === "/api/loan-quotes") return route.fulfill({ json: quote });
    if (path === "/api/loans" && route.request().method() === "POST") return route.fulfill({ status: 201, json: { id: "loan-1" } });
    if (path === "/api/loans/loan-1/invitations") return route.fulfill({ status: 201, json: { token: "safe-token", shortCode: "123456", expiresAt: "2026-07-20T00:00:00Z" } });
    return route.fulfill({ status: 404, json: { message: "fixture missing" } });
  });

  await page.goto("/master/profile");
  await expect(page.getByRole("heading", { name: "Основные данные" })).toBeVisible();
  await page.goto("/master/create-loan");
  await page.getByLabel("ФИО заёмщика").fill("Петров Пётр Петрович");
  await page.getByLabel("Телефон заёмщика").fill("+79991112233");
  await page.getByRole("button", { name: "Продолжить" }).click();
  await page.getByLabel("Сумма займа").fill("100000");
  await page.getByRole("button", { name: "Рассчитать займ" }).click();
  await expect(page.getByRole("heading", { name: "Итоги займа" })).toBeVisible();
  await page.getByRole("button", { name: "Посмотреть график платежей" }).click();
  await page.getByRole("button", { name: "Проверить условия" }).click();
  await page.getByLabel(/я проверил данные сторон/i).check();
  await page.getByRole("button", { name: "Создать приглашение" }).click();
  await expect(page.getByRole("heading", { name: "Приглашение готово" })).toBeVisible();
  await expect(page.getByText(/резервный код: 123456/i)).toBeVisible();
});

test("lender records disbursement only after borrower accepts terms", async ({ page }) => {
  const payloads: unknown[] = [];
  const acceptedLoan = {
    id: "loan-1",
    borrowerName: "Петров Пётр",
    borrowerContact: "+79991112233",
    amount: 100000,
    remainingAmount: 100000,
    ratePercent: "20",
    monthlyPayment: 9263,
    totalRepayment: 111156,
    termMonths: 12,
    frequency: "monthly",
    status: "terms_confirmed",
    schedule: [],
  };
  await page.route("**/api/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/loans/loan-1" && route.request().method() === "GET") return route.fulfill({ json: acceptedLoan });
    if (path === "/api/payment-requests/loan-1") return route.fulfill({ json: [] });
    if (path === "/api/loans/loan-1/timeline") return route.fulfill({ json: [] });
    if (path === "/api/loans/loan-1/disbursements") {
      payloads.push(route.request().postDataJSON());
      return route.fulfill({ status: 201, json: { id: "disbursement-1", status: "awaiting_receipt_confirmation" } });
    }
    return route.fulfill({ status: 404, json: { message: "fixture missing" } });
  });

  await page.goto("/master/loan/loan-1");
  await expect(page.getByRole("heading", { name: "Заёмщик подтвердил условия" })).toBeVisible();
  await page.getByPlaceholder("Номер операции или комментарий").fill("operation-42");
  await page.getByRole("button", { name: /Зафиксировать выдачу 100.*000 ₽/ }).click();
  await expect.poll(() => payloads.length).toBe(1);
  expect(payloads[0]).toMatchObject({ amount: 100000, method: "СБП", reference: "operation-42" });
});

test("lender closes a fully repaid loan", async ({ page }) => {
  let closeRequests = 0;
  let repaidLoan = {
    id: "loan-1",
    borrowerName: "Петров Пётр",
    borrowerContact: "+79991112233",
    amount: 100000,
    remainingAmount: 0,
    ratePercent: "20",
    monthlyPayment: 9263,
    totalRepayment: 111156,
    termMonths: 12,
    frequency: "monthly",
    status: "active",
    schedule: [],
  };
  await page.route("**/api/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/loans/loan-1" && route.request().method() === "GET") return route.fulfill({ json: repaidLoan });
    if (path === "/api/payment-requests/loan-1") return route.fulfill({ json: [] });
    if (path === "/api/loans/loan-1/timeline") return route.fulfill({ json: [] });
    if (path === "/api/loans/loan-1/close") {
      closeRequests += 1;
      repaidLoan = { ...repaidLoan, status: "closed" };
      return route.fulfill({ json: { status: "closed" } });
    }
    return route.fulfill({ status: 404, json: { message: "fixture missing" } });
  });

  await page.goto("/master/loan/loan-1");
  await page.getByRole("button", { name: "Подтвердить закрытие займа" }).click();
  await expect.poll(() => closeRequests).toBe(1);
  const ratingButton = page.getByRole("button", { name: "Оценить заёмщика на 5" });
  await expect(ratingButton).toBeVisible();
  expect(await ratingButton.evaluate((element) => {
    const box = element.getBoundingClientRect();
    return box.width >= 44 && box.height >= 44;
  })).toBe(true);
});
