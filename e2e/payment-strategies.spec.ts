import { expect, test } from "@playwright/test";

for (const strategy of ["reduce-term", "reduce-payment"] as const) {
  test(`increased payment supports ${strategy}`, async ({ page }) => {
    const payloads: Record<"preview" | "confirm", any> = { preview: null, confirm: null };
    const loan = { id: "loan-1", borrowerName: "Пётр", borrowerContact: "+79990000000", amount: 100000, remainingAmount: 90000, ratePercent: "20", monthlyPayment: 10000, totalRepayment: 110000, termMonths: 10, frequency: "monthly", status: "active", schedule: [{ id: "s1", date: "2026-08-17", amount: 10000, principalPart: 8500, interestPart: 1500, remainingAfter: 81500, status: "upcoming" }] };
    await page.route("**/api/**", async (route) => {
      const path = new URL(route.request().url()).pathname;
      if (path === "/api/loans/loan-1") return route.fulfill({ json: loan });
      if (path === "/api/payment-requests/loan-1") return route.fulfill({ json: [{ id: "pay-1", amount: 20000, status: "pending" }] });
      if (path === "/api/loans/loan-1/timeline") return route.fulfill({ json: [] });
      if (path === "/api/payment-requests/pay-1/preview") { payloads.preview = route.request().postDataJSON(); return route.fulfill({ json: { oldTerm: 10, newTerm: strategy === "reduce-term" ? 7 : 10, oldRegularPayment: 10000, newRegularPayment: strategy === "reduce-payment" ? 8000 : 10000, interestSavings: 2000, schedule: loan.schedule } }); }
      if (path === "/api/payment-requests/pay-1/confirm") { payloads.confirm = route.request().postDataJSON(); return route.fulfill({ json: { remainingPrincipal: 70000 } }); }
      return route.fulfill({ status: 404, json: {} });
    });
    await page.goto("/master/loan/loan-1");
    await page.getByTestId("button-confirm-pay-1").click();
    await page.getByTestId(`button-strategy-${strategy}`).click();
    await expect(page.getByRole("heading", { name: "Предварительный расчёт" })).toBeVisible();
    await page.getByRole("button", { name: "Подтвердить платёж и новый график" }).click();
    const expectedStrategy = strategy.replace("-", "_");
    expect(payloads.preview).toMatchObject({ amountMinor: 20000, strategy: expectedStrategy });
    expect(payloads.confirm).toMatchObject({ amountMinor: 20000, strategy: expectedStrategy });
  });
}
