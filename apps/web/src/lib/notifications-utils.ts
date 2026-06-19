import { isToday, isYesterday } from "date-fns";

import type { Notification } from "@/types";

export type NotificationFilter = "ALL" | "SYSTEM" | "COMMENT" | "REVIEW" | "DEADLINE" | "UNREAD";

export function filterNotifications(
  notifications: Notification[],
  filter: NotificationFilter
) {
  if (filter === "ALL") {
    return notifications;
  }

  if (filter === "UNREAD") {
    return notifications.filter((notification) => !notification.isRead);
  }

  return notifications.filter((notification) => notification.type === filter);
}

export function groupNotificationsByDay(notifications: Notification[]) {
  const groups = new Map<string, Notification[]>();

  for (const notification of notifications) {
    const createdAt = new Date(notification.createdAt);
    const key = isToday(createdAt)
      ? "Сегодня"
      : isYesterday(createdAt)
        ? "Вчера"
        : "Ранее";

    const current = groups.get(key) ?? [];
    current.push(notification);
    groups.set(key, current);
  }

  return Array.from(groups.entries()).map(([label, items]) => ({
    label,
    items
  }));
}
