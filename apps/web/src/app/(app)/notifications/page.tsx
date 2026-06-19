"use client";

import { useEffect, useMemo, useState } from "react";
import { BellRing, CheckCheck, Circle } from "lucide-react";
import { toast } from "sonner";

import { EmptyState } from "@/components/common/empty-state";
import { ErrorState } from "@/components/common/error-state";
import { PageHeader } from "@/components/common/page-header";
import { PageLoader } from "@/components/common/page-loader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { api } from "@/lib/api";
import { groupNotificationsByDay, type NotificationFilter } from "@/lib/notifications-utils";
import { formatDate } from "@/lib/utils";
import { useRealtimeStore } from "@/store/realtime-store";
import type { Notification } from "@/types";

const filters: Array<{ key: NotificationFilter; label: string }> = [
  { key: "ALL", label: "Все" },
  { key: "SYSTEM", label: "Система" },
  { key: "COMMENT", label: "Комментарии" },
  { key: "REVIEW", label: "Проверка" },
  { key: "UNREAD", label: "Непрочитанные" }
];

const typeLabels = {
  SYSTEM: "Система",
  COMMENT: "Комментарий",
  REVIEW: "Проверка",
  DEADLINE: "Дедлайн"
};

export default function NotificationsPage() {
  const notificationsRevision = useRealtimeStore((state) => state.notificationsRevision);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [filter, setFilter] = useState<NotificationFilter>("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadNotifications = async (currentFilter: NotificationFilter) => {
    setLoading(true);
    setError(null);

    const params = new URLSearchParams();

    if (currentFilter === "UNREAD") {
      params.set("unreadOnly", "true");
    } else if (currentFilter !== "ALL") {
      params.set("type", currentFilter);
    }

    try {
      setNotifications(await api.get<Notification[]>(`/notifications?${params.toString()}`));
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Не удалось загрузить уведомления"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadNotifications(filter);
  }, [filter, notificationsRevision]);

  const unreadCount = useMemo(
    () => notifications.filter((notification) => !notification.isRead).length,
    [notifications]
  );
  const groupedNotifications = useMemo(
    () => groupNotificationsByDay(notifications),
    [notifications]
  );

  const markAllRead = async () => {
    await api.patch("/notifications/read-all");
    setNotifications((current) => current.map((item) => ({ ...item, isRead: true })));
    toast.success("Все уведомления прочитаны");
  };

  const markRead = async (notification: Notification) => {
    if (notification.isRead) {
      return;
    }

    await api.patch(`/notifications/${notification.id}/read`);
    setNotifications((current) =>
      current.map((item) => (item.id === notification.id ? { ...item, isRead: true } : item))
    );
  };

  if (loading && notifications.length === 0) {
    return <PageLoader label="Загружаем ленту уведомлений..." />;
  }

  if (error && notifications.length === 0) {
    return (
      <ErrorState
        title="Не удалось загрузить уведомления"
        description={error}
      />
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Уведомления"
        description="Все изменения и решения по отчётам."
        action={
          <Button data-testid="notifications-mark-all-read" variant="secondary" onClick={markAllRead}>
            <CheckCheck className="h-4 w-4" />
            Отметить все прочитанным
          </Button>
        }
      />

      <Card className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          {filters.map((item) => (
            <button
              className={`rounded-full px-4 py-2 text-sm font-medium transition ${
                filter === item.key
                  ? "bg-violet text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
              key={item.key}
              onClick={() => setFilter(item.key)}
              type="button"
            >
              {item.label}
            </button>
          ))}
          <span className="ml-auto rounded-full bg-slate-100 px-4 py-2 text-sm font-medium text-slate-600">
            Непрочитанных: {unreadCount}
          </span>
        </div>
      </Card>

      {loading ? <PageLoader label="Обновляем уведомления..." /> : null}

      {notifications.length === 0 ? (
        <EmptyState
          title="Уведомлений пока нет"
          description="Новые события появятся здесь автоматически."
        />
      ) : (
        groupedNotifications.map((group) => (
          <div className="space-y-4" key={group.label}>
            <div className="flex items-center gap-3">
              <div className="h-px flex-1 bg-slate-200" />
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">
                {group.label}
              </p>
              <div className="h-px flex-1 bg-slate-200" />
            </div>

            <div className="space-y-4">
              {group.items.map((notification) => (
                <Card
                  className={`cursor-pointer transition ${
                    notification.isRead
                      ? "opacity-80"
                      : "border-violet/20 bg-violet/5 shadow-soft"
                  }`}
                  data-testid={`notification-card-${notification.id}`}
                  key={notification.id}
                  onClick={() => void markRead(notification)}
                >
                  <div className="flex items-start gap-4">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-violet shadow-sm">
                      <BellRing className="h-5 w-5" />
                    </div>
                    <div className="flex-1">
                      <div className="flex flex-col gap-2 md:flex-row md:items-start md:justify-between">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-semibold text-navy">{notification.title}</p>
                            {!notification.isRead ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-violet/10 px-2.5 py-1 text-xs font-semibold text-violet">
                                <Circle className="h-2.5 w-2.5 fill-current" />
                                Новое
                              </span>
                            ) : null}
                          </div>
                          <p className="mt-2 text-sm text-slate-600">{notification.message}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-xs text-slate-400">{formatDate(notification.createdAt)}</p>
                          <span className="mt-2 inline-flex rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
                            {typeLabels[notification.type]}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          </div>
        ))
      )}
    </div>
  );
}
