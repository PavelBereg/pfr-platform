import {
  NotificationChannel,
  NotificationDeliveryStatus,
  NotificationType
} from "@prisma/client";

import { prisma } from "../../lib/prisma.js";
import { emitRealtimeEvent } from "../../realtime/ws.js";

type NotificationQuery = {
  type?: NotificationType;
  unreadOnly?: boolean;
};

function buildDeliverySeed(notificationId: string, user: { id: string; email: string; telegramHandle: string | null }, payload: { title: string; message: string; type: NotificationType }) {
  return [
    {
      notificationId,
      userId: user.id,
      channel: NotificationChannel.IN_APP,
      recipient: "in-app-feed",
      provider: "dpo-in-app",
      status: NotificationDeliveryStatus.MOCK_SENT,
      payload
    },
    {
      notificationId,
      userId: user.id,
      channel: NotificationChannel.EMAIL,
      recipient: user.email,
      provider: "mock-email",
      status: NotificationDeliveryStatus.MOCK_SENT,
      payload
    },
    {
      notificationId,
      userId: user.id,
      channel: NotificationChannel.TELEGRAM,
      recipient: user.telegramHandle ?? "not-configured",
      provider: "mock-telegram",
      status: user.telegramHandle
        ? NotificationDeliveryStatus.MOCK_SENT
        : NotificationDeliveryStatus.SKIPPED,
      errorMessage: user.telegramHandle ? null : "Telegram handle not configured",
      payload
    }
  ];
}

export async function createNotification(data: {
  userId: string;
  title: string;
  message: string;
  type?: NotificationType;
}) {
  const type = data.type ?? NotificationType.SYSTEM;
  const user = await prisma.user.findUnique({
    where: {
      id: data.userId
    },
    select: {
      id: true,
      email: true,
      telegramHandle: true
    }
  });

  const notification = await prisma.notification.create({
    data: {
      ...data,
      type
    }
  });

  if (user) {
    await prisma.notificationDelivery.createMany({
      data: buildDeliverySeed(notification.id, user, {
        title: notification.title,
        message: notification.message,
        type
      })
    });
  }

  emitRealtimeEvent(
    [{ userId: data.userId }],
    {
      type: "notification.created",
      payload: notification
    }
  );

  return notification;
}

export function listNotifications(userId: string, query?: NotificationQuery) {
  return prisma.notification.findMany({
    where: {
      userId,
      type: query?.type,
      isRead: query?.unreadOnly ? false : undefined
    },
    orderBy: {
      createdAt: "desc"
    }
  });
}

export async function getNotificationChannels(userId: string) {
  const [user, deliveries] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        email: true,
        telegramHandle: true
      }
    }),
    prisma.notificationDelivery.findMany({
      where: {
        userId
      },
      orderBy: {
        createdAt: "desc"
      },
      take: 18
    })
  ]);

  const channels = [NotificationChannel.IN_APP, NotificationChannel.EMAIL, NotificationChannel.TELEGRAM].map(
    (channel) => {
      const channelDeliveries = deliveries.filter((delivery) => delivery.channel === channel);
      const latest = channelDeliveries[0];
      const recipient =
        channel === NotificationChannel.IN_APP
          ? "Лента платформы"
          : channel === NotificationChannel.EMAIL
            ? user?.email ?? "Не настроен"
            : user?.telegramHandle ?? "Не подключен";

      return {
        channel,
        recipient,
        configured:
          channel === NotificationChannel.IN_APP
            ? true
            : channel === NotificationChannel.EMAIL
              ? Boolean(user?.email)
              : Boolean(user?.telegramHandle),
        provider:
          channel === NotificationChannel.IN_APP
            ? "dpo-in-app"
            : channel === NotificationChannel.EMAIL
              ? "mock-email"
              : "mock-telegram",
        lastStatus: latest?.status ?? NotificationDeliveryStatus.SKIPPED,
        lastDeliveryAt: latest?.createdAt ?? null,
        deliveriesCount: channelDeliveries.length
      };
    }
  );

  return {
    channels,
    recentDeliveries: deliveries
  };
}

export async function markNotificationRead(notificationId: string, userId: string) {
  const result = await prisma.notification.updateMany({
    where: { id: notificationId, userId },
    data: {
      isRead: true
    }
  });

  if (result.count > 0) {
    emitRealtimeEvent(
      [{ userId }],
      {
        type: "notification.read",
        payload: {
          notificationId
        }
      }
    );
  }

  return result;
}

export async function markAllNotificationsRead(userId: string) {
  const result = await prisma.notification.updateMany({
    where: { userId, isRead: false },
    data: {
      isRead: true
    }
  });

  if (result.count > 0) {
    emitRealtimeEvent(
      [{ userId }],
      {
        type: "notification.read-all",
        payload: {
          userId
        }
      }
    );
  }

  return result;
}
