import webpush from "web-push";
import { db } from "./db";
import { pushSubscriptions, scheduleItems, loans, lenderProfiles, notifications } from "@shared/schema";
import { eq, and, inArray, isNull } from "drizzle-orm";
import { format } from "date-fns";
import { NotificationService } from "./services/notification-service";
import { notificationRepository } from "./routes/notifications";
import { classifyPaymentReminder } from "./services/payment-reminder-policy";

const VAPID_PUBLIC_KEY = process.env.VAPID_PUBLIC_KEY!;
const VAPID_PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY!;

if (VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY) {
  webpush.setVapidDetails(
    "mailto:meloan@example.com",
    VAPID_PUBLIC_KEY,
    VAPID_PRIVATE_KEY
  );
}

async function sendPush(endpoint: string, p256dh: string, auth: string, payload: object) {
  try {
    await webpush.sendNotification(
      { endpoint, keys: { p256dh, auth } },
      JSON.stringify(payload)
    );
  } catch (error: any) {
    if (error.statusCode === 410 || error.statusCode === 404) {
      await db.delete(pushSubscriptions).where(eq(pushSubscriptions.endpoint, endpoint));
      return;
    }
    console.error("Push send failed");
    throw error;
  }
}

export const safePushGateway = {
  async send({ recipientType, recipientId, payload }: { recipientType: "lender" | "borrower"; recipientId: string; payload: object }) {
    const subscriptions = recipientType === "lender"
      ? await db.select().from(pushSubscriptions).where(and(eq(pushSubscriptions.type, "lender"), eq(pushSubscriptions.userId, recipientId)))
      : await db.select().from(pushSubscriptions).where(and(eq(pushSubscriptions.type, "borrower"), eq(pushSubscriptions.phone, recipientId)));
    await Promise.all(subscriptions.map((subscription) =>
      sendPush(subscription.endpoint, subscription.p256dh, subscription.auth, payload),
    ));
  },
};

const notificationService = new NotificationService({ repository: notificationRepository, push: safePushGateway });

export async function notifyLenderPaymentRequest(loanId: string, amount: number) {
  void loanId; void amount;
  await dispatchPendingPushNotifications();
}

export async function notifyBorrowerPaymentConfirmed(loanId: string, amount: number) {
  void loanId; void amount;
  await dispatchPendingPushNotifications();
}

export async function checkUpcomingPayments() {
  const today = format(new Date(), "yyyy-MM-dd");

  const upcomingItems = await db.select().from(scheduleItems)
    .where(inArray(scheduleItems.status, ["upcoming", "overdue"]));

  for (const item of upcomingItems) {
    const [loan] = await db.select().from(loans).where(eq(loans.id, item.loanId));
    if (!loan) continue;
    const reminderKind = classifyPaymentReminder(item, loan.status, today);
    if (!reminderKind) continue;

    const phone = loan.borrowerContact.replace(/\D/g, "");
    const normalizedPhone = phone.length >= 10 ? phone.slice(-10) : phone;
    const isOverdue = reminderKind === "overdue";
    const eventType = isOverdue ? "payment_overdue_reminder" : "payment_due_tomorrow";

    await notificationService.publish({
      recipientType: "borrower", recipientId: normalizedPhone, loanId: loan.id, category: "reminder", eventType,
      title: isOverdue ? "Платёж просрочен" : "Завтра платёж",
      body: `Сумма платежа: ${item.amount.toLocaleString("ru-RU")} ₽`, actionUrl: "/borrower/payments", dedupeKey: `reminder:${eventType}:${item.id}:${today}:borrower`,
    });

    if (loan.lenderProfileId) {
      const [profile] = await db.select().from(lenderProfiles).where(eq(lenderProfiles.id, loan.lenderProfileId));
      if (profile) {
        await notificationService.publish({
          recipientType: "lender", recipientId: profile.userId, loanId: loan.id, category: "reminder", eventType,
          title: isOverdue ? "Платёж просрочен" : "Завтра ожидается платёж",
          body: `${loan.borrowerName}: ${item.amount.toLocaleString("ru-RU")} ₽`, actionUrl: `/master/loan/${loan.id}`, dedupeKey: `reminder:${eventType}:${item.id}:${today}:lender`,
        });
      }
    }
  }
}

export async function dispatchPendingPushNotifications() {
  const pending = await db.select().from(notifications)
    .where(isNull(notifications.pushDispatchedAt)).limit(100);
  for (const notification of pending) {
    await notificationService.deliverPush(notification.id, notification.recipientType, notification.recipientId, notification.category);
  }
}

export function startPaymentReminders() {
  checkUpcomingPayments().catch(() => console.error("Payment reminder check failed"));
  dispatchPendingPushNotifications().catch(() => console.error("Push dispatch failed"));

  setInterval(() => {
    checkUpcomingPayments().catch(() => console.error("Payment reminder check failed"));
  }, 60 * 60 * 1000);
  setInterval(() => {
    dispatchPendingPushNotifications().catch(() => console.error("Push dispatch failed"));
  }, 60 * 1000);
}
