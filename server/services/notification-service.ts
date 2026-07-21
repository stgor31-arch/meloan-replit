export type RecipientType = "lender" | "borrower";
export type NotificationCategory = "payment" | "loan" | "reminder";

export interface NotificationInput {
  recipientType: RecipientType;
  recipientId: string;
  loanId?: string;
  category: NotificationCategory;
  eventType: string;
  title: string;
  body: string;
  actionUrl?: string;
  dedupeKey?: string;
}

export interface NotificationPreferences {
  pushEnabled: boolean;
  paymentEvents: boolean;
  loanEvents: boolean;
  reminders: boolean;
}

export interface NotificationRepository {
  create(input: NotificationInput): Promise<any>;
  getPreferences(recipientType: RecipientType, recipientId: string): Promise<NotificationPreferences>;
  claimPush?(id: string): Promise<boolean>;
  releasePush?(id: string): Promise<void>;
}

export interface SafePushGateway {
  send(input: { recipientType: RecipientType; recipientId: string; payload: { title: string; body: string; url: string } }): Promise<void>;
}

function categoryEnabled(preferences: NotificationPreferences, category: NotificationCategory) {
  if (category === "payment") return preferences.paymentEvents;
  if (category === "loan") return preferences.loanEvents;
  return preferences.reminders;
}

export class NotificationService {
  constructor(private readonly dependencies: { repository: NotificationRepository; push: SafePushGateway }) {}

  async publish(input: NotificationInput) {
    const notification = await this.dependencies.repository.create(input);
    if (!notification) return null;
    await this.deliverPush(notification.id, input.recipientType, input.recipientId, input.category);
    return notification;
  }

  async deliverPush(notificationId: string, recipientType: RecipientType, recipientId: string, category: NotificationCategory) {
    const preferences = await this.dependencies.repository.getPreferences(recipientType, recipientId);
    if (!preferences.pushEnabled || !categoryEnabled(preferences, category)) return;
    const claimed = await this.dependencies.repository.claimPush?.(notificationId) ?? true;
    if (!claimed) return;
    try {
      await this.dependencies.push.send({ recipientType, recipientId, payload: {
        title: "Новое уведомление Meloan",
        body: "Откройте приложение, чтобы посмотреть обновление.",
        url: "/notifications",
      } });
    } catch {
      await this.dependencies.repository.releasePush?.(notificationId);
      console.error("Push delivery failed");
    }
  }
}
