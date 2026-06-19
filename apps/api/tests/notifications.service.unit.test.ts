import { beforeEach, describe, expect, it, vi } from "vitest";

const notificationCreate = vi.fn();
const notificationFindMany = vi.fn();
const notificationUpdateMany = vi.fn();
const userFindUnique = vi.fn();
const notificationDeliveryCreateMany = vi.fn();
const notificationDeliveryFindMany = vi.fn();
const emitRealtimeEvent = vi.fn();

vi.mock("../src/lib/prisma.js", () => ({
  prisma: {
    notification: {
      create: notificationCreate,
      findMany: notificationFindMany,
      updateMany: notificationUpdateMany
    },
    user: {
      findUnique: userFindUnique
    },
    notificationDelivery: {
      createMany: notificationDeliveryCreateMany,
      findMany: notificationDeliveryFindMany
    }
  }
}));

vi.mock("../src/realtime/ws.js", () => ({
  emitRealtimeEvent
}));

const {
  createNotification,
  getNotificationChannels,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead
} = await import("../src/modules/notifications/notifications.service.js");

describe("notifications service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("creates notification deliveries for in-app, email and telegram", async () => {
    userFindUnique.mockResolvedValue({
      id: "user-1",
      email: "student@example.com",
      telegramHandle: "@student_demo"
    });
    notificationCreate.mockResolvedValue({
      id: "notification-1",
      userId: "user-1",
      title: "Новый статус",
      message: "Отчет принят",
      type: "REVIEW"
    });

    await createNotification({
      userId: "user-1",
      title: "Новый статус",
      message: "Отчет принят",
      type: "REVIEW"
    });

    expect(notificationDeliveryCreateMany).toHaveBeenCalledWith({
      data: expect.arrayContaining([
        expect.objectContaining({
          channel: "IN_APP",
          provider: "dpo-in-app"
        }),
        expect.objectContaining({
          channel: "EMAIL",
          recipient: "student@example.com"
        }),
        expect.objectContaining({
          channel: "TELEGRAM",
          recipient: "@student_demo"
        })
      ])
    });
    expect(emitRealtimeEvent).toHaveBeenCalled();
  });

  it("passes filters to notifications query", async () => {
    notificationFindMany.mockResolvedValue([]);

    await listNotifications("user-1", {
      type: "COMMENT",
      unreadOnly: true
    });

    expect(notificationFindMany).toHaveBeenCalledWith({
      where: {
        userId: "user-1",
        type: "COMMENT",
        isRead: false
      },
      orderBy: {
        createdAt: "desc"
      }
    });
  });

  it("builds channel overview from recent deliveries", async () => {
    userFindUnique.mockResolvedValue({
      email: "student@example.com",
      telegramHandle: null
    });
    notificationDeliveryFindMany.mockResolvedValue([
      {
        id: "delivery-1",
        channel: "EMAIL",
        recipient: "student@example.com",
        provider: "mock-email",
        status: "MOCK_SENT",
        createdAt: new Date("2026-06-10T10:00:00.000Z")
      }
    ]);

    const result = await getNotificationChannels("user-1");

    expect(result.channels).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          channel: "EMAIL",
          configured: true,
          lastStatus: "MOCK_SENT"
        }),
        expect.objectContaining({
          channel: "TELEGRAM",
          configured: false,
          recipient: "Не подключен"
        })
      ])
    );
  });

  it("marks one notification as read for its owner", async () => {
    notificationUpdateMany.mockResolvedValue({ count: 1 });

    await markNotificationRead("notification-1", "user-1");

    expect(notificationUpdateMany).toHaveBeenCalledWith({
      where: { id: "notification-1", userId: "user-1" },
      data: {
        isRead: true
      }
    });
    expect(emitRealtimeEvent).toHaveBeenCalledWith(
      [{ userId: "user-1" }],
      {
        type: "notification.read",
        payload: {
          notificationId: "notification-1"
        }
      }
    );
  });

  it("marks all unread notifications as read", async () => {
    notificationUpdateMany.mockResolvedValue({ count: 4 });

    await markAllNotificationsRead("user-1");

    expect(notificationUpdateMany).toHaveBeenCalledWith({
      where: { userId: "user-1", isRead: false },
      data: {
        isRead: true
      }
    });
    expect(emitRealtimeEvent).toHaveBeenCalledWith(
      [{ userId: "user-1" }],
      {
        type: "notification.read-all",
        payload: {
          userId: "user-1"
        }
      }
    );
  });
});
