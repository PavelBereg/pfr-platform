"use client";

import Link from "next/link";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { Eye, Search } from "lucide-react";

import { EmptyState } from "@/components/common/empty-state";
import { ErrorState } from "@/components/common/error-state";
import { PageHeader } from "@/components/common/page-header";
import { PageLoader } from "@/components/common/page-loader";
import { StatsCard } from "@/components/dashboard/stats-card";
import { ReportStatusBadge } from "@/components/reports/report-status-badge";
import { ReviewReportCard } from "@/components/reports/review-report-card";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { api } from "@/lib/api";
import { getDeadlineBadgeClass, getDeadlineMeta } from "@/lib/deadline-utils";
import { buildReportListQuery } from "@/lib/report-utils";
import { cn, formatDate, formatShortDate } from "@/lib/utils";
import { useAuthStore } from "@/store/auth-store";
import { useRealtimeStore } from "@/store/realtime-store";
import type { Group, Paginated, Report, ReportStatus, Subject } from "@/types";

type QueueFilter = "ALL" | "SUBMITTED" | "IN_REVIEW" | "NEEDS_REVISION";

export default function TeacherWorkspacePage() {
  const user = useAuthStore((state) => state.user);
  const reportsRevision = useRealtimeStore((state) => state.reportsRevision);
  const [reportsData, setReportsData] = useState<Paginated<Report> | null>(null);
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<QueueFilter>("ALL");
  const [subjectId, setSubjectId] = useState("");
  const [groupId, setGroupId] = useState("");
  const deferredSearch = useDeferredValue(search);

  const queryString = buildReportListQuery({
    page: 1,
    limit: 50,
    search: deferredSearch,
    status: status === "ALL" ? "ALL" : status,
    subjectId,
    groupId,
    sortBy: "updatedAt",
    sortOrder: "desc"
  });

  useEffect(() => {
    const loadLookups = async () => {
      try {
        const [subjectsData, groupsData] = await Promise.all([
          api.get<Subject[]>("/subjects"),
          api.get<Group[]>("/groups")
        ]);
        setSubjects(subjectsData);
        setGroups(groupsData);
      } catch {
        setSubjects([]);
        setGroups([]);
      }
    };

    void loadLookups();
  }, []);

  useEffect(() => {
    const loadReports = async () => {
      setLoading(true);
      setError(null);

      try {
        const reports = await api.get<Paginated<Report>>(`/reports?${queryString}`);
        setReportsData(reports);
      } catch (requestError) {
        setError(
          requestError instanceof Error
            ? requestError.message
            : "Не удалось загрузить очередь проверок"
        );
      } finally {
        setLoading(false);
      }
    };

    void loadReports();
  }, [queryString, reportsRevision]);

  const reports = useMemo(() => reportsData?.items ?? [], [reportsData]);
  const selectedReport = useMemo(
    () => reports.find((report) => report.id === selectedReportId) ?? reports[0] ?? null,
    [reports, selectedReportId]
  );

  useEffect(() => {
    if (selectedReport) {
      setSelectedReportId(selectedReport.id);
    }
  }, [selectedReport]);

  const stats = useMemo(
    () => ({
      total: reports.length,
      queue: reports.filter((report) => report.status === "SUBMITTED").length,
      inReview: reports.filter((report) => report.status === "IN_REVIEW").length,
      needsRevision: reports.filter((report) => report.status === "NEEDS_REVISION").length
    }),
    [reports]
  );

  if (user?.role === "STUDENT") {
    return (
      <EmptyState
        title="Панель проверки недоступна"
        description="Раздел предназначен для преподавателей и администраторов."
      />
    );
  }

  if (loading && !reportsData) {
    return <PageLoader label="Формируем очередь проверок..." />;
  }

  if (error && !reportsData) {
    return (
      <ErrorState
        title="Не удалось загрузить teacher workspace"
        description={error}
      />
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Проверка отчетов"
        description="Очередь проверки и быстрые решения."
      />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatsCard accent="#123A72" label="Всего в выборке" value={stats.total} />
        <StatsCard accent="#2158A8" label="Новые отчеты" value={stats.queue} />
        <StatsCard accent="#D1A72A" label="Уже в проверке" value={stats.inReview} />
        <StatsCard accent="#B65442" label="Требуют доработки" value={stats.needsRevision} />
      </div>

      <Card className="space-y-4">
        <div className="grid gap-3 xl:grid-cols-[1.2fr_0.8fr_0.8fr_0.8fr]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              className="pl-11"
              data-testid="teacher-search-input"
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Поиск по студенту, отчету или заданию..."
              value={search}
            />
          </div>
          <select
            data-testid="teacher-status-select"
            className="flex h-11 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm"
            onChange={(event) => setStatus(event.target.value as QueueFilter)}
            value={status}
          >
            <option value="ALL">Все статусы</option>
            <option value="SUBMITTED">Новые</option>
            <option value="IN_REVIEW">На проверке</option>
            <option value="NEEDS_REVISION">Доработка</option>
          </select>
          <select
            data-testid="teacher-subject-select"
            className="flex h-11 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm"
            onChange={(event) => setSubjectId(event.target.value)}
            value={subjectId}
          >
            <option value="">Все дисциплины</option>
            {subjects.map((subject) => (
              <option key={subject.id} value={subject.id}>
                {subject.name}
              </option>
            ))}
          </select>
          <select
            data-testid="teacher-group-select"
            className="flex h-11 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm"
            onChange={(event) => setGroupId(event.target.value)}
            value={groupId}
          >
            <option value="">Все группы</option>
            {groups.map((group) => (
              <option key={group.id} value={group.id}>
                {group.name}
              </option>
            ))}
          </select>
        </div>
      </Card>

      {loading && reportsData ? <PageLoader label="Обновляем teacher workspace..." /> : null}

      {reports.length === 0 ? (
        <EmptyState
          title="Очередь пуста"
          description="Смените фильтры или проверьте другой статус."
        />
      ) : (
        <div className="grid gap-5 xl:grid-cols-[1.1fr_0.9fr]">
          <Card className="overflow-hidden">
            <div className="mb-4">
              <CardTitle>Очередь проверок</CardTitle>
              <CardDescription>
                Кликните по строке, чтобы открыть быструю панель проверки справа.
              </CardDescription>
            </div>
            <div className="overflow-x-auto">
              <Table>
                <THead>
                  <TR>
                    <TH>Студент</TH>
                    <TH>Отчет</TH>
                    <TH>Статус</TH>
                    <TH>Дедлайн</TH>
                  </TR>
                </THead>
                <TBody>
                  {reports.map((report) => {
                    const deadlineMeta = getDeadlineMeta(report.task.deadline);

                    return (
                      <TR
                        className={cn(
                          "cursor-pointer transition hover:bg-slate-50",
                          selectedReport?.id === report.id && "bg-violet/5"
                        )}
                        key={report.id}
                        onClick={() => setSelectedReportId(report.id)}
                      >
                        <TD>
                          <p className="font-medium text-navy">{report.student.fullName}</p>
                          <p className="text-xs text-slate-400">{report.student.group?.name ?? "Без группы"}</p>
                        </TD>
                        <TD>
                          <p className="font-medium text-navy">{report.title}</p>
                          <p className="text-xs text-slate-400">{report.task.subject.name}</p>
                        </TD>
                        <TD>
                          <ReportStatusBadge status={report.status} />
                        </TD>
                        <TD>
                          <p className="font-medium text-navy">{formatShortDate(report.task.deadline)}</p>
                          <span
                            className={cn(
                              "mt-1 inline-flex rounded-full px-2.5 py-1 text-xs font-semibold",
                              getDeadlineBadgeClass(deadlineMeta.tone)
                            )}
                          >
                            {deadlineMeta.label}
                          </span>
                        </TD>
                      </TR>
                    );
                  })}
                </TBody>
              </Table>
            </div>
          </Card>

          {selectedReport ? (
            <div className="space-y-5">
              <Card>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <CardTitle>{selectedReport.title}</CardTitle>
                    <CardDescription>
                      {selectedReport.student.fullName} • {selectedReport.task.subject.name}
                    </CardDescription>
                  </div>
                  <ReportStatusBadge status={selectedReport.status} />
                </div>

                <div className="mt-5 grid gap-4 md:grid-cols-2">
                  <div className="rounded-2xl bg-slate-50 p-4">
                    <p className="text-xs uppercase tracking-wide text-slate-400">Последний апдейт</p>
                    <p className="mt-2 font-semibold text-navy">{formatDate(selectedReport.updatedAt)}</p>
                  </div>
                  <div className="rounded-2xl bg-slate-50 p-4">
                    <p className="text-xs uppercase tracking-wide text-slate-400">Комментариев</p>
                    <p className="mt-2 font-semibold text-navy">{selectedReport.comments.length}</p>
                  </div>
                </div>

                <div className="mt-5">
                  <p className="text-sm font-semibold text-navy">Последние замечания и контекст</p>
                  <div className="mt-3 space-y-3">
                    {selectedReport.comments.slice(-2).map((comment) => (
                      <div key={comment.id} className="rounded-2xl border border-slate-100 bg-slate-50 px-4 py-3 text-sm text-slate-600">
                        <p className="font-medium text-navy">{comment.author.fullName}</p>
                        <p className="mt-1">{comment.text}</p>
                      </div>
                    ))}
                    {selectedReport.comments.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-slate-200 px-4 py-4 text-sm text-slate-500">
                        Пока нет комментариев. Можно сразу вынести первое решение по работе.
                      </div>
                    ) : null}
                  </div>
                </div>

                <Link className="mt-5 inline-flex" href={`/reports/${selectedReport.id}`}>
                  <Button variant="secondary">
                    <Eye className="h-4 w-4" />
                    Открыть полную карточку
                  </Button>
                </Link>
              </Card>

              <ReviewReportCard
                report={selectedReport}
                onUpdated={(updatedReport) => {
                  setReportsData((current) =>
                    current
                      ? {
                          ...current,
                          items: current.items.map((item) =>
                            item.id === updatedReport.id ? updatedReport : item
                          )
                        }
                      : current
                  );
                  setSelectedReportId(updatedReport.id);
                }}
              />
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
