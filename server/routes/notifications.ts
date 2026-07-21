import type { Express } from "express";
import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import { z } from "zod";
import { db } from "../db";
import { notificationPreferences, notifications } from "@shared/schema";
import type { NotificationPreferences, RecipientType } from "../services/notification-service";

export interface NotificationRecipient {
  type: RecipientType;
  id: string;
  loanIds?: string[];
}

const preferencesSchema = z.object({
  pushEnabled: z.boolean(),
  paymentEvents: z.boolean(),
  loanEvents: z.boolean(),
  reminders: z.boolean(),
});

const defaults: NotificationPreferences = {
  pushEnabled: false,
  paymentEvents: true,
  loanEvents: true,
  reminders: true,
};

function fromRow(row: typeof notificationPreferences.$inferSelect | undefined): NotificationPreferences {
  if (!row) return defaults;
  return {
    pushEnabled: Boolean(row.pushEnabled),
    paymentEvents: Boolean(row.paymentEvents),
    loanEvents: Boolean(row.loanEvents),
    reminders: Boolean(row.reminders),
  };
}

export const notificationRepository = {
  async create(input: any) {
    const [row] = await db.insert(notifications).values(input).onConflictDoNothing().returning();
    return row;
  },
  async claimPush(id: string) {
    const [claimed] = await db.update(notifications).set({ pushDispatchedAt: new Date() }).where(and(
      eq(notifications.id, id),
      isNull(notifications.pushDispatchedAt),
    )).returning({ id: notifications.id });
    return Boolean(claimed);
  },
  async releasePush(id: string) {
    await db.update(notifications).set({ pushDispatchedAt: null }).where(eq(notifications.id, id));
  },
  async getPreferences(recipientType: RecipientType, recipientId: string) {
    const [row] = await db.select().from(notificationPreferences).where(and(
      eq(notificationPreferences.recipientType, recipientType),
      eq(notificationPreferences.recipientId, recipientId),
    ));
    return fromRow(row);
  },
};

export function registerNotificationRoutes(app: Express, resolveRecipient: (req: unknown) => Promise<NotificationRecipient | null>): void {
  async function recipientOrReject(req: any, res: any) {
    const recipient = await resolveRecipient(req);
    if (!recipient) res.status(401).json({ message: "Authentication required" });
    return recipient;
  }

  app.get("/api/notifications", async (req, res) => {
    const recipient = await recipientOrReject(req, res);
    if (!recipient) return;
    const ownership = recipient.type === "borrower"
      ? and(eq(notifications.recipientType, recipient.type), eq(notifications.recipientId, recipient.id), inArray(notifications.loanId, recipient.loanIds ?? []))
      : and(eq(notifications.recipientType, recipient.type), eq(notifications.recipientId, recipient.id));
    const rows = await db.select().from(notifications).where(ownership).orderBy(desc(notifications.createdAt)).limit(100);
    res.json(rows);
  });

  app.patch("/api/notifications/:id/read", async (req, res) => {
    const recipient = await recipientOrReject(req, res);
    if (!recipient) return;
    const [row] = await db.update(notifications).set({ readAt: new Date() }).where(and(
      eq(notifications.id, req.params.id),
      eq(notifications.recipientType, recipient.type),
      eq(notifications.recipientId, recipient.id),
      ...(recipient.type === "borrower" ? [inArray(notifications.loanId, recipient.loanIds ?? [])] : []),
    )).returning();
    if (!row) return res.status(404).json({ message: "Notification not found" });
    res.json(row);
  });

  app.post("/api/notifications/read-all", async (req, res) => {
    const recipient = await recipientOrReject(req, res);
    if (!recipient) return;
    await db.update(notifications).set({ readAt: new Date() }).where(and(
      eq(notifications.recipientType, recipient.type),
      eq(notifications.recipientId, recipient.id),
      ...(recipient.type === "borrower" ? [inArray(notifications.loanId, recipient.loanIds ?? [])] : []),
    ));
    res.json({ success: true });
  });

  app.get("/api/notification-settings", async (req, res) => {
    const recipient = await recipientOrReject(req, res);
    if (!recipient) return;
    res.json(await notificationRepository.getPreferences(recipient.type, recipient.id));
  });

  app.put("/api/notification-settings", async (req, res) => {
    const recipient = await recipientOrReject(req, res);
    if (!recipient) return;
    const parsed = preferencesSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: "Invalid notification settings" });
    const values = Object.fromEntries(Object.entries(parsed.data).map(([key, value]) => [key, value ? 1 : 0]));
    const [row] = await db.insert(notificationPreferences).values({
      recipientType: recipient.type,
      recipientId: recipient.id,
      ...values,
    }).onConflictDoUpdate({
      target: [notificationPreferences.recipientType, notificationPreferences.recipientId],
      set: { ...values, updatedAt: new Date() },
    }).returning();
    res.json(fromRow(row));
  });
}
