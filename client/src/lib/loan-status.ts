import type { LoanStatus } from "@shared/loan-status";

export type LoanStatusTone =
  | "neutral"
  | "info"
  | "success"
  | "warning"
  | "danger";

export interface LoanStatusPresentation {
  label: string;
  tone: LoanStatusTone;
}

const PRESENTATION: Record<LoanStatus, LoanStatusPresentation> = {
  draft: { label: "Черновик", tone: "neutral" },
  pending: { label: "Ожидает подтверждения заёмщика", tone: "info" },
  invitation_sent: { label: "Приглашение отправлено", tone: "info" },
  invitation_viewed: { label: "Приглашение просмотрено", tone: "info" },
  awaiting_borrower_confirmation: {
    label: "Ожидает подтверждения заёмщика",
    tone: "info",
  },
  terms_confirmed: { label: "Условия подтверждены", tone: "success" },
  awaiting_disbursement: {
    label: "Ожидает выдачи денег",
    tone: "warning",
  },
  awaiting_receipt_confirmation: {
    label: "Ожидает подтверждения получения",
    tone: "warning",
  },
  active: { label: "Активен", tone: "success" },
  overdue: { label: "Есть просрочка", tone: "danger" },
  closed: { label: "Погашен", tone: "neutral" },
  rejected: { label: "Отклонён", tone: "neutral" },
  cancelled: { label: "Отменён", tone: "neutral" },
  change_requested: { label: "Запрошено изменение", tone: "warning" },
};

export function getLoanStatusPresentation(
  status: LoanStatus,
): LoanStatusPresentation {
  return PRESENTATION[status];
}
