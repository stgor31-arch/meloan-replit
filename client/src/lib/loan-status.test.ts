import { describe, expect, it } from "vitest";
import { getLoanStatusPresentation } from "./loan-status";

describe("getLoanStatusPresentation", () => {
  it.each([
    ["draft", "Черновик", "neutral"],
    ["awaiting_borrower_confirmation", "Ожидает подтверждения заёмщика", "info"],
    ["awaiting_disbursement", "Ожидает выдачи денег", "warning"],
    ["active", "Активен", "success"],
    ["overdue", "Есть просрочка", "danger"],
    ["closed", "Погашен", "neutral"],
  ] as const)("maps %s to localized UI", (status, label, tone) => {
    expect(getLoanStatusPresentation(status)).toEqual({ label, tone });
  });
});
