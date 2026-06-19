import { describe, expect, it } from "vitest";

import { filterNotifications, groupNotificationsByDay } from "./notifications-utils";
import type { Notification } from "@/types";

const notifications: Notification[] = [
  {
    id: "1",
    title: "Комментарий",
    message: "Новый комментарий",
    type: "COMMENT",
    isRead: false,
    createdAt: new Date().toISOString()
  },
  {
    id: "2",
    title: "Система",
    message: "Обновление",
    type: "SYSTEM",
    isRead: true,
    createdAt: new Date(Date.now() - 86400000).toISOString()
  }
];

describe("notifications utils", () => {
  it("filters unread notifications", () => {
    expect(filterNotifications(notifications, "UNREAD")).toHaveLength(1);
  });

  it("groups notifications by relative day", () => {
    const groups = groupNotificationsByDay(notifications);

    expect(groups.length).toBeGreaterThan(0);
    expect(groups[0]?.items.length).toBeGreaterThan(0);
  });
});
