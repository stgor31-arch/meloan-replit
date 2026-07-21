import { describe, expect, it, vi } from "vitest";
import { NotificationService, type NotificationRepository } from "./notification-service";

function setup(pushEnabled = true) {
  const notifications: any[] = [];
  const repository: NotificationRepository = {
    create: vi.fn(async (value) => {
      const row = { id: "notification-1", readAt: null, createdAt: new Date(), ...value };
      notifications.push(row);
      return row;
    }),
    getPreferences: vi.fn(async () => ({ pushEnabled, paymentEvents: true, loanEvents: true, reminders: true })),
    claimPush: vi.fn(async () => true),
    releasePush: vi.fn(async () => undefined),
  };
  const push = { send: vi.fn(async () => undefined) };
  return { service: new NotificationService({ repository, push }), repository, notifications, push };
}

describe("NotificationService", () => {
  it("keeps the in-app notification when push delivery fails", async () => {
    const { service, repository, notifications, push } = setup();
    push.send.mockRejectedValueOnce(new Error("push unavailable"));

    const result = await service.publish({
      recipientType: "lender",
      recipientId: "user-1",
      category: "payment",
      eventType: "payment_reported",
      title: "Получен новый платёж",
      body: "Заёмщик сообщил о платеже 12 500 ₽",
      actionUrl: "/master/loan/loan-secret",
    });

    expect(result.id).toBe("notification-1");
    expect(notifications).toHaveLength(1);
    expect(push.send).toHaveBeenCalledOnce();
    expect(repository.releasePush).toHaveBeenCalledWith("notification-1");
  });

  it("never sends sensitive financial data in a push payload", async () => {
    const { service, push } = setup();

    await service.publish({
      recipientType: "borrower",
      recipientId: "session-1",
      category: "payment",
      eventType: "payment_confirmed",
      title: "Платёж 12 500 ₽ подтверждён Иваном Ивановым",
      body: "Остаток по займу loan-secret: 87 500 ₽",
      actionUrl: "/borrower/overview?loanId=loan-secret",
    });

    const payload = push.send.mock.calls[0][0];
    const serialized = JSON.stringify(payload);
    expect(payload).toEqual({
      recipientType: "borrower",
      recipientId: "session-1",
      payload: {
        title: "Новое уведомление Meloan",
        body: "Откройте приложение, чтобы посмотреть обновление.",
        url: "/notifications",
      },
    });
    expect(serialized).not.toMatch(/12 500|Иван|87 500|loan-secret/);
  });

  it("honours category and push preferences", async () => {
    const { service, repository, push } = setup(false);
    await service.publish({ recipientType: "lender", recipientId: "user-1", category: "loan", eventType: "loan_updated", title: "Займ обновлён", body: "Детали" });
    expect(push.send).not.toHaveBeenCalled();
    expect(repository.claimPush).not.toHaveBeenCalled();
  });

  it("does not send when another worker already claimed the notification", async () => {
    const { service, repository, push } = setup();
    repository.claimPush = vi.fn().mockResolvedValue(false);
    await service.publish({ recipientType: "lender", recipientId: "user-1", category: "loan", eventType: "loan_updated", title: "Займ обновлён", body: "Детали" });
    expect(push.send).not.toHaveBeenCalled();
  });
});
