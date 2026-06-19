"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";

import { EmptyState } from "@/components/common/empty-state";
import { ErrorState } from "@/components/common/error-state";
import { PageHeader } from "@/components/common/page-header";
import { PageLoader } from "@/components/common/page-loader";
import { StatsCard } from "@/components/dashboard/stats-card";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { api } from "@/lib/api";
import { REPORT_STATUS_LABELS, ROLE_LABELS } from "@/lib/constants";
import { getDeadlineBadgeClass, getDeadlineMeta } from "@/lib/deadline-utils";
import { formatDate } from "@/lib/utils";
import { useRealtimeStore } from "@/store/realtime-store";
import type { AnalyticsOverview } from "@/types";

const pieColors = ["#2158A8", "#3F7E6B", "#D1A72A", "#B65442", "#7C8AA6", "#123A72"];

const pipelineLabels = {
  submitted: "Новые отправки",
  inReview: "В проверке",
  needsRevision: "На доработке",
  accepted: "Принято",
  rejected: "Отклонено"
} as const;

export default function AnalyticsPage() {
  const analyticsRevision = useRealtimeStore((state) => state.analyticsRevision);
  const [analytics, setAnalytics] = useState<AnalyticsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);

    try {
      setAnalytics(await api.get<AnalyticsOverview>("/analytics/overview"));
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : "Не удалось загрузить аналитику"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [analyticsRevision]);

  const pipelineData = useMemo(() => {
    if (!analytics) {
      return [];
    }

    return (Object.keys(pipelineLabels) as Array<keyof typeof pipelineLabels>).map((key) => ({
      key,
      label: pipelineLabels[key],
      value: analytics.reviewPipeline[key]
    }));
  }, [analytics]);

  const focusTitle = useMemo(() => {
    if (!analytics) {
      return "";
    }

    if (analytics.role === "STUDENT") {
      return "Сильные и активные дисциплины";
    }

    if (analytics.role === "TEACHER") {
      return "Самые активные студенты";
    }

    return "Ключевые драйверы платформы";
  }, [analytics]);

  const focusDescription = useMemo(() => {
    if (!analytics) {
      return "";
    }

    if (analytics.role === "STUDENT") {
      return "Какие предметы сейчас сильнее всего влияют на ваш прогресс и загрузку.";
    }

    if (analytics.role === "TEACHER") {
      return "Кто формирует основной поток отчетов и где нужна дополнительная поддержка.";
    }

    return "Куда сейчас смещается операционная нагрузка всей системы отчетности.";
  }, [analytics]);

  if (loading) {
    return <PageLoader label="Собираем показатели и графики..." />;
  }

  if (error) {
    return (
      <ErrorState
        title="Не удалось загрузить аналитику"
        description={error}
        onRetry={() => void load()}
      />
    );
  }

  if (!analytics) {
    return (
      <EmptyState
        title="Аналитика временно недоступна"
        description="Сервис не вернул данные. Повторите попытку чуть позже."
      />
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Аналитика"
        description={`Показатели и динамика для роли "${ROLE_LABELS[analytics.role]}"`}
      />

      <Card className="overflow-hidden bg-[radial-gradient(circle_at_top_right,rgba(91,92,226,0.18),transparent_32%),linear-gradient(135deg,rgba(255,255,255,0.98),rgba(244,247,255,0.98))]">
        <div className="grid gap-8 xl:grid-cols-[1.15fr_0.85fr]">
          <div>
            <p className="inline-flex rounded-full bg-accent px-3 py-1 text-xs font-semibold uppercase tracking-[0.22em] text-secondary">
              {ROLE_LABELS[analytics.role]}
            </p>
            <h2 className="mt-4 font-[family-name:var(--font-display)] text-3xl font-semibold text-navy">
              {analytics.roleSummary.headline}
            </h2>
            <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600">
              {analytics.roleSummary.subheadline}
            </p>

            <div className="mt-6 grid gap-4 md:grid-cols-2">
              {analytics.roleSummary.cards.map((card) => (
                <div
                  className="rounded-[24px] border border-white/70 bg-white/80 p-5 shadow-soft"
                  key={card.label}
                >
                  <div
                    className="mb-4 h-1.5 w-16 rounded-full"
                    style={{ backgroundColor: card.accent }}
                  />
                  <p className="text-sm text-slate-500">{card.label}</p>
                  <p className="mt-3 text-3xl font-semibold text-navy">{card.value}</p>
                  <p className="mt-2 text-sm text-slate-500">{card.description}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-1">
            <div className="rounded-[26px] border border-navy/6 bg-navy p-6 text-white shadow-panel">
              <p className="text-xs uppercase tracking-[0.22em] text-white/55">Accepted rate</p>
              <p className="mt-4 text-5xl font-semibold">{analytics.acceptedRate}%</p>
              <p className="mt-3 max-w-md text-sm text-white/70">
                Доля успешно закрытых работ относительно всего потока, который относится к вашей
                роли.
              </p>
            </div>
            <div className="rounded-[26px] border border-amber-100 bg-amber-50 p-6">
              <p className="text-xs uppercase tracking-[0.22em] text-amber-500">Deadline health</p>
              <div className="mt-4 grid gap-3 sm:grid-cols-3 xl:grid-cols-1">
                <div className="rounded-[20px] bg-white px-4 py-4 shadow-sm">
                  <p className="text-xs text-slate-400">Планово</p>
                  <p className="mt-2 text-2xl font-semibold text-navy">{analytics.deadlineHealth.upcoming}</p>
                </div>
                <div className="rounded-[20px] bg-white px-4 py-4 shadow-sm">
                  <p className="text-xs text-slate-400">Скоро сдача</p>
                  <p className="mt-2 text-2xl font-semibold text-navy">{analytics.deadlineHealth.dueSoon}</p>
                </div>
                <div className="rounded-[20px] bg-white px-4 py-4 shadow-sm">
                  <p className="text-xs text-slate-400">Просрочено</p>
                  <p className="mt-2 text-2xl font-semibold text-navy">{analytics.deadlineHealth.overdue}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </Card>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatsCard accent="#2158A8" label="Всего отчетов" value={analytics.totals.totalReports} />
        <StatsCard accent="#3F7E6B" label="Принято" value={analytics.totals.accepted} />
        <StatsCard accent="#D1A72A" label="В активном цикле" value={analytics.totals.inReview} />
        <StatsCard accent="#B65442" label="Требуют доработки" value={analytics.totals.needsRevision} />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.05fr_0.95fr]">
        <Card className="min-h-[390px]">
          <CardTitle>Успешность и структура статусов</CardTitle>
          <CardDescription>
            Как сейчас распределены отчеты по этапам проверки и закрытия.
          </CardDescription>
          <div className="mt-6 h-[300px]">
            <ResponsiveContainer height="100%" width="100%">
              <PieChart>
                <Pie data={analytics.byStatus} dataKey="count" innerRadius={72} outerRadius={112}>
                  {analytics.byStatus.map((entry, index) => (
                    <Cell key={entry.status} fill={pieColors[index % pieColors.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend formatter={(value) => REPORT_STATUS_LABELS[value as keyof typeof REPORT_STATUS_LABELS]} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="min-h-[390px]">
          <CardTitle>Активность по месяцам</CardTitle>
          <CardDescription>
            Динамика отправок за последние шесть месяцев с акцентом на текущий темп.
          </CardDescription>
          <div className="mt-6 h-[300px]">
            <ResponsiveContainer height="100%" width="100%">
              <LineChart data={analytics.byMonth}>
                <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" />
                <XAxis dataKey="label" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Line
                  dataKey="value"
                  dot={{ fill: "#2158A8", r: 5 }}
                  stroke="#2158A8"
                  strokeWidth={3}
                  type="monotone"
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr_1fr]">
        <Card className="min-h-[380px]">
          <CardTitle>{focusTitle}</CardTitle>
          <CardDescription>{focusDescription}</CardDescription>
          {analytics.bySubject.length ? (
            <div className="mt-6 h-[280px]">
              <ResponsiveContainer height="100%" width="100%">
                <BarChart data={analytics.bySubject}>
                  <CartesianGrid stroke="#E2E8F0" strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#123A72" radius={[12, 12, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="mt-6 rounded-[22px] border border-dashed border-slate-200 px-4 py-5 text-sm text-slate-500">
              Пока недостаточно данных для построения среза.
            </div>
          )}
        </Card>

        <Card className="min-h-[380px]">
          <CardTitle>Pipeline проверки</CardTitle>
          <CardDescription>
            Сколько работ находится на каждом этапе review и где копится нагрузка.
          </CardDescription>
          <div className="mt-6 space-y-4">
            {pipelineData.map((item, index) => {
              const max = Math.max(...pipelineData.map((entry) => entry.value), 1);
              const width = `${Math.max(16, Math.round((item.value / max) * 100))}%`;

              return (
                <div className="space-y-2" key={item.key}>
                  <div className="flex items-center justify-between gap-4">
                    <p className="text-sm font-medium text-navy">{item.label}</p>
                    <p className="text-sm text-slate-500">{item.value}</p>
                  </div>
                  <div className="h-3 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width,
                        backgroundColor: pieColors[index % pieColors.length]
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-8 grid grid-cols-2 gap-3">
            {analytics.topEntities.map((item) => (
              <div className="rounded-[22px] border border-slate-100 bg-slate-50 px-4 py-4" key={item.label}>
                <p className="text-xs uppercase tracking-[0.18em] text-slate-400">{item.description}</p>
                <p className="mt-3 text-lg font-semibold text-navy">{item.label}</p>
                <p className="mt-2 text-2xl font-semibold text-violet">{item.value}</p>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div className="grid gap-5 xl:grid-cols-[0.9fr_1.1fr]">
        <Card>
          <CardTitle>Тепловая карта активности</CardTitle>
          <CardDescription>
            Быстрый способ увидеть волны нагрузки и месяцы с пиковым потоком отчетов.
          </CardDescription>
          <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3">
            {analytics.byMonth.map((month) => (
              <div
                className="rounded-[24px] p-4 text-white shadow-soft"
                key={month.label}
                style={{
                  background: `linear-gradient(135deg, rgba(31,42,90,0.92), rgba(91,92,226,${0.4 + month.value / Math.max(analytics.totals.totalReports, 1)}))`
                }}
              >
                <p className="text-sm font-semibold">{month.label}</p>
                <p className="mt-3 text-3xl font-semibold">{month.value}</p>
                <p className="mt-2 text-xs text-white/70">Отправок за период</p>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <CardTitle>Ближайшие дедлайны</CardTitle>
          <CardDescription>
            Отсюда удобно увидеть, какие задания уже горят, а какие еще идут по плану.
          </CardDescription>
          <div className="mt-6 grid gap-3">
            {analytics.deadlines.length ? (
              analytics.deadlines.map((task) => {
                const deadlineMeta = getDeadlineMeta(task.deadline);

                return (
                  <div
                    className="flex flex-col gap-4 rounded-[24px] border border-slate-100 bg-slate-50 px-5 py-4 md:flex-row md:items-center md:justify-between"
                    key={task.id}
                  >
                    <div>
                      <p className="font-semibold text-navy">{task.title}</p>
                      <p className="mt-1 text-sm text-slate-500">
                        {task.subject.name} • {task.subject.teacher.fullName}
                      </p>
                    </div>
                    <div className="flex flex-col items-start gap-2 md:items-end">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${getDeadlineBadgeClass(deadlineMeta.tone)}`}
                      >
                        {deadlineMeta.label}
                      </span>
                      <p className="text-sm text-slate-500">{formatDate(task.deadline)}</p>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="rounded-[24px] border border-dashed border-slate-200 px-4 py-5 text-sm text-slate-500">
                Нет дедлайнов для отображения в текущем срезе роли.
              </div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
