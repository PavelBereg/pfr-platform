"use client";

import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { BellRing, Mail, MoonStar, RadioTower, Send, SunMedium } from "lucide-react";
import { toast } from "sonner";

import { EmptyState } from "@/components/common/empty-state";
import { PageHeader } from "@/components/common/page-header";
import { PageLoader } from "@/components/common/page-loader";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";
import { ROLE_LABELS } from "@/lib/constants";
import { cn, formatDate } from "@/lib/utils";
import { useAuthStore } from "@/store/auth-store";
import { useRealtimeStore } from "@/store/realtime-store";
import { useThemeStore } from "@/store/theme-store";
import type { NotificationChannelOverview, User } from "@/types";

type ProfileFormValues = {
  fullName: string;
  telegramHandle: string;
};

const channelIcons = {
  IN_APP: BellRing,
  EMAIL: Mail,
  TELEGRAM: Send
} as const;

const channelLabels = {
  IN_APP: "In-app",
  EMAIL: "Email",
  TELEGRAM: "Telegram"
} as const;

const deliveryStatusLabels = {
  MOCK_SENT: "Demo-delivery",
  FAILED: "Ошибка",
  SKIPPED: "Не настроен"
} as const;

export default function SettingsPage() {
  const user = useAuthStore((state) => state.user);
  const setSession = useAuthStore((state) => state.setSession);
  const accessToken = useAuthStore((state) => state.accessToken);
  const theme = useThemeStore((state) => state.theme);
  const setTheme = useThemeStore((state) => state.setTheme);
  const connectionState = useRealtimeStore((state) => state.connectionState);
  const notificationsRevision = useRealtimeStore((state) => state.notificationsRevision);
  const [channels, setChannels] = useState<NotificationChannelOverview | null>(null);
  const [loadingChannels, setLoadingChannels] = useState(true);
  const {
    register,
    reset,
    handleSubmit,
    formState: { isSubmitting }
  } = useForm<ProfileFormValues>({
    defaultValues: {
      fullName: user?.fullName ?? "",
      telegramHandle: user?.telegramHandle ?? ""
    }
  });

  useEffect(() => {
    reset({
      fullName: user?.fullName ?? "",
      telegramHandle: user?.telegramHandle ?? ""
    });
  }, [reset, user]);

  useEffect(() => {
    const loadChannels = async () => {
      setLoadingChannels(true);

      try {
        setChannels(await api.get<NotificationChannelOverview>("/notifications/channels"));
      } catch {
        setChannels(null);
      } finally {
        setLoadingChannels(false);
      }
    };

    void loadChannels();
  }, [notificationsRevision]);

  const onSubmit = handleSubmit(async (values) => {
    try {
      const updated = await api.patch<User>("/users/me", {
        fullName: values.fullName,
        telegramHandle: values.telegramHandle.trim() ? values.telegramHandle.trim() : null
      });

      if (accessToken) {
        setSession({ accessToken, user: updated });
      }

      toast.success("Профиль обновлен");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Не удалось обновить профиль");
    }
  });

  const connectionMeta = useMemo(() => {
    if (connectionState === "connected") {
      return {
        label: "WebSocket подключен",
        tone: "bg-emerald-100 text-emerald-700"
      };
    }

    if (connectionState === "connecting") {
      return {
        label: "Подключаем realtime",
        tone: "bg-amber-100 text-amber-700"
      };
    }

    return {
      label: "Realtime недоступен",
      tone: "bg-rose-100 text-rose-700"
    };
  }, [connectionState]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Настройки"
        description="Профиль, тема и каналы уведомлений."
      />

      <div className="grid gap-5 xl:grid-cols-[0.92fr_1.08fr]">
        <Card>
          <CardTitle>Профиль</CardTitle>
          <CardDescription>Основные данные текущего пользователя и контакты для внешних уведомлений.</CardDescription>
          <div className="mt-5 space-y-4 text-sm">
            <div>
              <p className="text-muted-foreground">Email</p>
              <p className="mt-1 font-medium text-navy">{user?.email}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Роль</p>
              <p className="mt-1 font-medium text-navy">
                {user ? ROLE_LABELS[user.role] : "Неизвестно"}
              </p>
            </div>
            <div>
              <p className="text-muted-foreground">Группа</p>
              <p className="mt-1 font-medium text-navy">{user?.group?.name ?? "—"}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Telegram</p>
              <p className="mt-1 font-medium text-navy">{user?.telegramHandle ?? "Не подключен"}</p>
            </div>
          </div>
        </Card>

        <Card>
          <CardTitle>Изменить данные</CardTitle>
          <CardDescription>Обновите имя и Telegram-канал.</CardDescription>
          <form className="mt-5 space-y-4" onSubmit={onSubmit}>
            <Input
              data-testid="settings-fullname-input"
              placeholder="ФИО"
              {...register("fullName", { required: true, minLength: 3 })}
            />
            <Input
              data-testid="settings-telegram-input"
              placeholder="@telegram_handle"
              {...register("telegramHandle")}
            />
            <Button data-testid="settings-save-button" disabled={isSubmitting} type="submit">
              {isSubmitting ? "Сохраняем..." : "Сохранить изменения"}
            </Button>
          </form>
        </Card>
      </div>

      <div className="grid gap-5 xl:grid-cols-[0.85fr_1.15fr]">
        <Card>
          <div className="flex items-start justify-between gap-4">
            <div>
              <CardTitle>Тема интерфейса</CardTitle>
              <CardDescription>Светлый и тёмный режим с сохранением выбора между сессиями.</CardDescription>
            </div>
            <span className={cn("rounded-full px-3 py-1 text-xs font-semibold", connectionMeta.tone)}>
              {connectionMeta.label}
            </span>
          </div>

          <div className="mt-5 grid gap-3 md:grid-cols-2">
            <button
              aria-label="Light mode"
              data-testid="theme-light-button"
              className={cn(
                "rounded-[24px] border p-5 text-left transition",
                theme === "light"
                  ? "border-secondary/25 bg-accent shadow-soft"
                  : "border-border bg-card hover:border-primary/30"
              )}
              onClick={() => setTheme("light")}
              type="button"
            >
              <SunMedium className="h-5 w-5 text-secondary" />
              <p className="mt-4 font-semibold text-navy">Светлая тема</p>
              <p className="mt-2 text-sm text-muted-foreground">
                Основной режим для работы и показа.
              </p>
            </button>

            <button
              aria-label="Dark mode"
              data-testid="theme-dark-button"
              className={cn(
                "rounded-[24px] border p-5 text-left transition",
                theme === "dark"
                  ? "border-secondary/25 bg-secondary/10 shadow-soft"
                  : "border-border bg-card hover:border-primary/30"
              )}
              onClick={() => setTheme("dark")}
              type="button"
            >
              <MoonStar className="h-5 w-5 text-secondary" />
              <p className="mt-4 font-semibold text-navy">Тёмная тема</p>
              <p className="mt-2 text-sm text-muted-foreground">
                Контрастный режим для вечерней работы.
              </p>
            </button>
          </div>
        </Card>

        <Card>
          <CardTitle>Каналы уведомлений</CardTitle>
          <CardDescription>Внутренняя лента, email и Telegram.</CardDescription>

          {loadingChannels ? (
            <div className="mt-6">
              <PageLoader label="Проверяем каналы уведомлений..." />
            </div>
          ) : channels ? (
            <div className="mt-5 space-y-5">
              <div className="grid gap-3 md:grid-cols-3">
                {channels.channels.map((channel) => {
                  const Icon = channelIcons[channel.channel];

                  return (
                    <div
                      className="rounded-[24px] border border-border bg-muted/50 p-4"
                      key={channel.channel}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-card shadow-sm">
                          <Icon className="h-5 w-5 text-violet" />
                        </div>
                        <span
                          className={cn(
                            "rounded-full px-2.5 py-1 text-[11px] font-semibold",
                            channel.configured
                              ? "bg-emerald-100 text-emerald-700"
                              : "bg-slate-200 text-slate-600"
                          )}
                        >
                          {channel.configured ? "Активен" : "Не настроен"}
                        </span>
                      </div>
                      <p className="mt-4 font-semibold text-navy">{channelLabels[channel.channel]}</p>
                      <p className="mt-2 text-sm text-muted-foreground">{channel.recipient}</p>
                      <p className="mt-4 text-xs text-muted-foreground">
                        {deliveryStatusLabels[channel.lastStatus]} • {channel.provider}
                      </p>
                    </div>
                  );
                })}
              </div>

              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <RadioTower className="h-4 w-4 text-violet" />
                  <p className="text-sm font-semibold text-navy">Последние доставки</p>
                </div>

                {channels.recentDeliveries.length ? (
                  channels.recentDeliveries.slice(0, 6).map((delivery) => (
                    <div
                      className="flex flex-col gap-3 rounded-[22px] border border-border bg-card/70 px-4 py-4 md:flex-row md:items-center md:justify-between"
                      key={delivery.id}
                    >
                      <div>
                        <p className="font-medium text-navy">{channelLabels[delivery.channel]}</p>
                        <p className="mt-1 text-sm text-muted-foreground">{delivery.recipient}</p>
                      </div>
                      <div className="text-left md:text-right">
                        <p className="text-sm text-muted-foreground">{formatDate(delivery.createdAt)}</p>
                        <p className="mt-1 text-xs font-semibold text-violet">
                          {deliveryStatusLabels[delivery.status]}
                        </p>
                      </div>
                    </div>
                  ))
                ) : (
                  <EmptyState
                    title="История доставок пуста"
                    description="Как только система сгенерирует новые уведомления, здесь появится аудит email и Telegram-каналов."
                  />
                )}
              </div>
            </div>
          ) : (
            <EmptyState
              title="Каналы пока недоступны"
              description="Не удалось получить аудит доставок. Повторите попытку позже."
            />
          )}
        </Card>
      </div>
    </div>
  );
}
