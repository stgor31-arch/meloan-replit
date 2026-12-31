import { apiRequest } from "./queryClient";

export interface LoanInvitation {
  id: string;
  purpose: "agreement" | "loan_access";
  token: string;
  shortCode: string;
  expiresAt: string;
  rememberedDevicesEnabled?: boolean;
}

export async function getMyProfile() {
  const res = await fetch("/api/my-profile", { credentials: "include" });
  if (!res.ok) {
    if (res.status === 401) return null;
    throw new Error("Failed to fetch profile");
  }
  return res.json();
}

export async function createLenderProfile(data: {
  name: string;
  passport: string;
  address: string;
  paymentInfo: string;
  phone: string;
}) {
  const res = await apiRequest("POST", "/api/lender-profile", data);
  return res.json();
}

export async function updateLenderProfile(id: string, data: any) {
  const res = await apiRequest("PUT", `/api/lender-profile/${id}`, data);
  return res.json();
}

export async function saveProfileSection(
  section: "basic" | "documents" | "payment",
  data: Record<string, unknown>,
) {
  const res = await apiRequest("PATCH", `/api/my-profile/${section}`, data);
  return res.json();
}

export async function createLoan(data: {
  lenderProfileId: string;
  borrowerName: string;
  borrowerContact: string;
  amount: number;
  termMonths: number;
  ratePercent: number;
  startDate: string;
  frequency: string;
}, idempotencyKey: string = crypto.randomUUID()) {
  const res = await fetch("/api/loans", {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      "Idempotency-Key": idempotencyKey,
    },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({ message: "Не удалось создать займ" }));
    throw new Error(body.message ?? "Не удалось создать займ");
  }
  return res.json();
}

export async function requestLoanQuote(data: {
  amount: number;
  termMonths: number;
  annualRatePercent: string;
  frequency: "once" | "monthly" | "weekly" | "daily";
  startDate: string;
  firstPaymentDate?: string;
}) {
  const res = await apiRequest("POST", "/api/loan-quotes", data);
  return res.json();
}

export async function createLoanInvitation(
  loanId: string,
  expiresInHours = 72,
): Promise<LoanInvitation> {
  const res = await apiRequest(
    "POST",
    `/api/loans/${loanId}/invitations`,
    { expiresInHours },
  );
  return res.json() as Promise<LoanInvitation>;
}

export async function getInvitation(token: string) {
  const res = await fetch(`/api/invitations/${encodeURIComponent(token)}`);
  if (!res.ok) return null;
  return res.json();
}

export async function markInvitationViewed(token: string) {
  const res = await fetch(
    `/api/invitations/${encodeURIComponent(token)}/view`,
    { method: "POST" },
  );
  if (!res.ok) throw new Error("Invitation unavailable");
  return res.json();
}

export async function lookupInvitationCode(phone: string, code: string) {
  const res = await apiRequest("POST", "/api/invitations/lookup-code", {
    phone,
    code,
  });
  return res.json();
}

export async function acceptInvitationTerms(
  token: string,
  data: {
    loanVersionId: string;
    borrowerPassport: string;
    borrowerAddress: string;
    acceptedDocumentVersionIds: string[];
  },
) {
  const res = await apiRequest(
    "POST",
    `/api/invitations/${encodeURIComponent(token)}/accept`,
    data,
  );
  return res.json();
}

export async function requestInvitationChange(token: string, reason: string) {
  const res = await apiRequest(
    "POST",
    `/api/invitations/${encodeURIComponent(token)}/request-change`,
    { reason },
  );
  return res.json();
}

export async function rejectInvitation(token: string, reason?: string) {
  const res = await apiRequest(
    "POST",
    `/api/invitations/${encodeURIComponent(token)}/reject`,
    { reason },
  );
  return res.json();
}

export async function createDisbursement(
  loanId: string,
  data: { amount: number; method: string; reference: string; disbursedAt: string },
) {
  const res = await apiRequest(
    "POST",
    `/api/loans/${loanId}/disbursements`,
    data,
  );
  return res.json();
}

export async function confirmDisbursementReceipt(
  loanId: string,
  disbursementId: string,
) {
  const res = await apiRequest(
    "POST",
    `/api/loans/${loanId}/disbursements/${disbursementId}/confirm-receipt`,
  );
  return res.json();
}

export async function getLoans() {
  const res = await fetch("/api/loans", { credentials: "include" });
  if (!res.ok) throw new Error("Failed to fetch loans");
  return res.json();
}

export async function getLenderDashboard() {
  const res = await fetch("/api/dashboard/lender", { credentials: "include" });
  if (!res.ok) throw new Error("Failed to fetch lender dashboard");
  return res.json();
}

export async function getBorrowerDashboard(accessToken: string) {
  const res = await fetch(`/api/dashboard/borrower/${encodeURIComponent(accessToken)}`, { credentials: "include" });
  if (!res.ok) throw new Error("Failed to fetch borrower dashboard");
  return res.json();
}

export async function getLoan(id: string) {
  const res = await fetch(`/api/loans/${id}`);
  if (!res.ok) return null;
  return res.json();
}

export async function rateLoan(id: string, type: "borrower" | "lender", stars: number) {
  const res = await apiRequest("POST", `/api/loans/${id}/rate`, { type, stars });
  return res.json();
}

export async function createPaymentRequest(data: { loanId: string; amount: number; timestamp?: string; reportedAt?: string; paymentMethod?: string; comment?: string; evidenceUrl?: string }) {
  const res = await apiRequest("POST", `/api/loans/${data.loanId}/payment-requests`, {
    amount: data.amount,
    reportedAt: data.reportedAt ?? data.timestamp ?? new Date().toISOString(),
    paymentMethod: data.paymentMethod ?? "other",
    comment: data.comment,
    evidenceUrl: data.evidenceUrl,
  });
  return res.json();
}

export async function getPaymentRequests(loanId: string) {
  const res = await fetch(`/api/payment-requests/${loanId}`);
  if (!res.ok) throw new Error("Failed to fetch payment requests");
  return res.json();
}

export async function previewPayment(requestId: string, data: { amountMinor: number; paidAt: string; strategy?: "reduce_term" | "reduce_payment" }) {
  const res = await apiRequest("POST", `/api/payment-requests/${requestId}/preview`, data);
  return res.json();
}

export async function confirmPayment(requestId: string, data: { amountMinor: number; paidAt: string; strategy?: "reduce_term" | "reduce_payment" }) {
  const res = await apiRequest("POST", `/api/payment-requests/${requestId}/confirm`, data);
  return res.json();
}

export async function getLoanTimeline(loanId: string) {
  const res = await fetch(`/api/loans/${loanId}/timeline`, { credentials: "include" });
  if (!res.ok) throw new Error("Failed to fetch timeline");
  return res.json();
}
export async function closeLoan(loanId: string) {
  const res = await apiRequest("POST", `/api/loans/${loanId}/close`);
  return res.json();
}
export async function reportLoanDiscrepancy(loanId: string, reason: string) {
  const res = await apiRequest("POST", `/api/loans/${loanId}/report-discrepancy`, { reason });
  return res.json();
}

export type NotificationSettings = { pushEnabled: boolean; paymentEvents: boolean; loanEvents: boolean; reminders: boolean };
export async function getNotifications() {
  const res = await fetch("/api/notifications", { credentials: "include" });
  if (!res.ok) throw new Error("Failed to fetch notifications");
  return res.json();
}
export async function markNotificationRead(id: string) {
  const res = await apiRequest("PATCH", `/api/notifications/${id}/read`);
  return res.json();
}
export async function markAllNotificationsRead() {
  const res = await apiRequest("POST", "/api/notifications/read-all");
  return res.json();
}
export async function getNotificationSettings(): Promise<NotificationSettings> {
  const res = await fetch("/api/notification-settings", { credentials: "include" });
  if (!res.ok) throw new Error("Failed to fetch notification settings");
  return res.json();
}
export async function updateNotificationSettings(settings: NotificationSettings) {
  const res = await apiRequest("PUT", "/api/notification-settings", settings);
  return res.json();
}

export async function getPlans() {
  const res = await fetch("/api/plans", { credentials: "include" });
  if (!res.ok) throw new Error("Failed to fetch plans");
  return res.json();
}
export async function getPlanUsage() {
  const res = await fetch("/api/account/plan-usage", { credentials: "include" });
  if (!res.ok) throw new Error("Failed to fetch plan usage");
  return res.json();
}
export async function recordPlanInterest(planCode: "expert" | "pro") {
  const res = await apiRequest("POST", "/api/plans/interest", { planCode });
  return res.json();
}
