"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { EmptyState } from "@/components/common/empty-state";
import { ErrorState } from "@/components/common/error-state";
import { PageHeader } from "@/components/common/page-header";
import { PageLoader } from "@/components/common/page-loader";
import { DeadlineCalendar } from "@/components/dashboard/deadline-calendar";
import { StatsCard } from "@/components/dashboard/stats-card";
import { ReportStatusBadge } from "@/components/reports/report-status-badge";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { api } from "@/lib/api";
import { formatShortDate } from "@/lib/utils";
import { useRealtimeStore } from "@/store/realtime-store";
import type { AnalyticsOverview, Notification, Paginated, Report } from "@/types";

export default function DashboardPage() {
  const analyticsRevision = useRealtimeStore((state) => state.analyticsRevision);
  const notificationsRevision = useRealtimeStore((state) => state.notificationsRevision);
  const reportsRevision = useRealtimeStore((state) => state.reportsRevision);
  const [analytics, setAnalytics] = useState<AnalyticsOverview | null>(null);
  const [reports, setReports] = useState<Report[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);

    try {
      const [analyticsData, reportsData, notificationsData] = await Promise.all([
        api.get<AnalyticsOverview>("/analytics/overview"),
        api.get<Paginated<Report>>("/reports?limit=5"),
        api.get<Notification[]>("/notifications")
      ]);
      setAnalytics(analyticsData);
      setReports(reportsData.items);
      setNotifications(notificationsData);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Не удалось загрузить данные дашборда"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [analyticsRevision, notificationsRevision, reportsRevision]);

  if (loading) {
    return <PageLoader label="Загружаем главную панель и последние события..." />;
  }

  if (error) {
    return (
      <ErrorState
        title="Не удалось загрузить дашборд"
        description={error}
        onRetry={() => void load()}
      />
    );
  }

  if (!analytics) {
    return (
      <EmptyState
        title="Не удалось загрузить данные"
        description="Проверьте подключение к API или повторите попытку позже."
      />
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Главная"
        description="Ключевые показатели и ближайшие действия."
      />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatsCard accent="#2158A8" href="/reports" label="Мои отчеты" value={analytics.totals.totalReports} />
        <StatsCard accent="#D1A72A" href="/reports?status=IN_REVIEW" label="На проверке" value={analytics.totals.inReview} />
        <StatsCard accent="#B65442" href="/reports?status=NEEDS_REVISION" label="Требуют доработки" value={analytics.totals.needsRevision} />
        <StatsCard accent="#3F7E6B" href="/reports?status=ACCEPTED" label="Принято" value={analytics.totals.accepted} />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.25fr_0.75fr]">
        <Card>
          <div className="mb-6 flex items-center justify-between">
            <div>
              <CardTitle>Последние отчеты</CardTitle>
              <CardDescription>Быстрый доступ к статусам и последним изменениям.</CardDescription>
            </div>
            <Link className="text-sm font-medium text-secondary" href="/reports">
              Смотреть все
            </Link>
          </div>

          <Table>
            <THead>
              <TR>
                <TH>Отчет</TH>
                <TH>Дисциплина</TH>
                <TH>Статус</TH>
                <TH>Дата</TH>
              </TR>
            </THead>
            <TBody>
              {reports.map((report) => (
                <TR key={report.id}>
                  <TD>
                    <Link className="font-medium text-navy hover:text-secondary" href={`/reports/${report.id}`}>
                      {report.title}
                    </Link>
                  </TD>
                  <TD>{report.task.subject.name}</TD>
                  <TD>
                    <ReportStatusBadge status={report.status} />
                  </TD>
                  <TD>{formatShortDate(report.submittedAt)}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </Card>

        <div className="space-y-5">
          <Card>
            <div className="mb-4 flex items-center justify-between">
              <CardTitle>Уведомления</CardTitle>
              <Link className="text-sm font-medium text-secondary" href="/notifications">
                Все
              </Link>
            </div>
            <div className="space-y-3">
              {notifications.slice(0, 4).map((notification) => (
                <div
                  key={notification.id}
                  className="rounded-2xl border border-slate-100 bg-slate-50 px-4 py-3"
                >
                  <p className="font-medium text-navy">{notification.title}</p>
                  <p className="mt-1 text-sm text-slate-500">{notification.message}</p>
                </div>
              ))}
            </div>
          </Card>

          <DeadlineCalendar deadlines={analytics.deadlines} />
        </div>
      </div>
    </div>
  );
}
