"use client";

import Link from "next/link";
import { useCallback, useDeferredValue, useEffect, useMemo, useState } from "react";
import { RotateCcw, Search, SlidersHorizontal, WandSparkles } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";

import { EmptyState } from "@/components/common/empty-state";
import { ErrorState } from "@/components/common/error-state";
import { PageHeader } from "@/components/common/page-header";
import { PageLoader } from "@/components/common/page-loader";
import { PaginationControls } from "@/components/common/pagination-controls";
import { StatsCard } from "@/components/dashboard/stats-card";
import { ReportStatusBadge } from "@/components/reports/report-status-badge";
import { UploadReportDialog } from "@/components/reports/upload-report-dialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { api } from "@/lib/api";
import { REPORT_STATUS_LABELS } from "@/lib/constants";
import { buildReportListQuery, getDeadlineMeta } from "@/lib/report-utils";
import { formatShortDate } from "@/lib/utils";
import { useAuthStore } from "@/store/auth-store";
import type { Group, Paginated, Report, ReportStatus, Subject, Task, User } from "@/types";

const quickFilters: Array<{ key: "ALL" | ReportStatus; label: string }> = [
  { key: "ALL", label: "Все" },
  { key: "SUBMITTED", label: "Новые" },
  { key: "IN_REVIEW", label: "На проверке" },
  { key: "NEEDS_REVISION", label: "Доработка" },
  { key: "ACCEPTED", label: "Приняты" },
  { key: "REJECTED", label: "Отклонены" }
];

type FiltersState = {
  search: string;
  status: "ALL" | ReportStatus;
  subjectId: string;
  groupId: string;
  studentId: string;
  sortBy: "updatedAt" | "submittedAt" | "title" | "status";
  sortOrder: "asc" | "desc";
  page: number;
  limit: number;
};

const defaultFilters: FiltersState = {
  search: "",
  status: "ALL",
  subjectId: "",
  groupId: "",
  studentId: "",
  sortBy: "updatedAt",
  sortOrder: "desc",
  page: 1,
  limit: 10
};

function parseStatus(value: string | null): FiltersState["status"] {
  if (!value) {
    return "ALL";
  }

  const allowed = new Set<ReportStatus>([
    "SUBMITTED",
    "IN_REVIEW",
    "NEEDS_REVISION",
    "ACCEPTED",
    "REJECTED",
    "DRAFT"
  ]);

  return allowed.has(value as ReportStatus) ? (value as ReportStatus) : "ALL";
}

export default function ReportsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const user = useAuthStore((state) => state.user);
  const [filters, setFilters] = useState<FiltersState>(() => ({
    ...defaultFilters,
    search: searchParams.get("search") ?? "",
    status: parseStatus(searchParams.get("status"))
  }));
  const deferredSearch = useDeferredValue(filters.search);
  const [reportsData, setReportsData] = useState<Paginated<Report> | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [students, setStudents] = useState<User[]>([]);
  const [lookupsLoading, setLookupsLoading] = useState(true);
  const [reportsLoading, setReportsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const composeTaskId = searchParams.get("taskId") ?? "";
  const composeTitle = searchParams.get("draftTitle") ?? "";
  const shouldOpenUpload = searchParams.get("upload") === "1";

  const queryString = buildReportListQuery({
    ...filters,
    search: deferredSearch
  });

  const loadLookups = useCallback(async () => {
    setLookupsLoading(true);

    try {
      const [tasksData, subjectsData, groupsData] = await Promise.all([
        api.get<Paginated<Task>>("/tasks?limit=50"),
        api.get<Subject[]>("/subjects"),
        api.get<Group[]>("/groups")
      ]);
      const studentsData =
        user?.role !== "STUDENT"
          ? await api.get<Paginated<User>>("/users?role=STUDENT&limit=50")
          : null;

      setTasks(tasksData.items);
      setSubjects(subjectsData);
      setGroups(groupsData);
      setStudents(studentsData?.items ?? []);
    } catch {
      setTasks([]);
      setSubjects([]);
      setGroups([]);
      setStudents([]);
    } finally {
      setLookupsLoading(false);
    }
  }, [user?.role]);

  const loadReports = useCallback(async () => {
    setReportsLoading(true);
    setError(null);

    try {
      setReportsData(await api.get<Paginated<Report>>(`/reports?${queryString}`));
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Не удалось загрузить список отчетов"
      );
    } finally {
      setReportsLoading(false);
    }
  }, [queryString]);

  useEffect(() => {
    void loadLookups();
  }, [loadLookups]);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  useEffect(() => {
    setFilters((current) => {
      const next = {
        ...current,
        search: searchParams.get("search") ?? "",
        status: parseStatus(searchParams.get("status"))
      };

      return JSON.stringify(next) === JSON.stringify(current) ? current : next;
    });
  }, [searchParams]);

  const reports = reportsData?.items ?? [];
  const summary = useMemo(() => {
    const items = reportsData?.items ?? [];

    return {
      total: reportsData?.meta.total ?? 0,
      accepted: items.filter((report) => report.status === "ACCEPTED").length,
      inReview: items.filter(
        (report) => report.status === "IN_REVIEW" || report.status === "SUBMITTED"
      ).length,
      needsRevision: items.filter((report) => report.status === "NEEDS_REVISION").length
    };
  }, [reportsData]);

  const sortedTasks = useMemo(
    () =>
      [...tasks].sort(
        (left, right) => new Date(left.deadline).getTime() - new Date(right.deadline).getTime()
      ),
    [tasks]
  );

  const updateFilters = (next: Partial<FiltersState>) => {
    setFilters((current) => ({
      ...current,
      ...next,
      page: Object.prototype.hasOwnProperty.call(next, "page") ? next.page ?? 1 : 1
    }));
  };

  const resetFilters = () => {
    setFilters(defaultFilters);
    router.replace("/reports");
  };

  const clearComposeState = () => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("upload");
    params.delete("taskId");
    params.delete("draftTitle");

    const nextUrl = params.toString() ? `/reports?${params.toString()}` : "/reports";
    router.replace(nextUrl);
  };

  if (lookupsLoading && reportsLoading && !reportsData) {
    return <PageLoader label="Готовим рабочий центр по отчетам..." />;
  }

  if (error && !reportsData) {
    return (
      <ErrorState
        title="Не удалось загрузить отчеты"
        description={error}
        onRetry={() => void loadReports()}
        hints={[
          "Проверьте, что backend доступен и авторизация не истекла.",
          "Если фильтры недавно менялись, попробуйте быстро сбросить их и загрузить список заново."
        ]}
        secondaryAction={{
          href: "/dashboard",
          label: "Вернуться на главную"
        }}
      />
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title={user?.role === "STUDENT" ? "Мои отчеты" : "Поток отчетов"}
        description="Все отчёты и статусы в одном месте."
        action={
          user?.role === "STUDENT" ? (
            <div className="flex flex-wrap gap-3">
              <Link href="/generator">
                <Button variant="secondary">
                  <WandSparkles className="h-4 w-4" />
                  Автогенерация по ГОСТ
                </Button>
              </Link>
              <UploadReportDialog
                defaultOpen={shouldOpenUpload}
                initialTaskId={composeTaskId}
                initialTitle={composeTitle}
                onDialogOpenChange={(open) => {
                  if (!open && shouldOpenUpload) {
                    clearComposeState();
                  }
                }}
                tasks={sortedTasks}
                onSubmitted={() => {
                  void loadReports();
                  clearComposeState();
                }}
              />
            </div>
          ) : undefined
        }
      />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatsCard accent="#2158A8" label="Найдено отчетов" value={summary.total} />
        <StatsCard accent="#D1A72A" label="На странице: проверка" value={summary.inReview} />
        <StatsCard accent="#B65442" label="На странице: доработка" value={summary.needsRevision} />
        <StatsCard accent="#3F7E6B" label="На странице: принято" value={summary.accepted} />
      </div>

      <Card className="space-y-5">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="relative w-full xl:max-w-xl">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              className="pl-11"
              onChange={(event) => updateFilters({ search: event.target.value })}
              placeholder="Поиск по названию отчета, заданию или студенту..."
              value={filters.search}
            />
          </div>

          <div className="flex flex-wrap gap-3">
            <Button onClick={resetFilters} variant="secondary">
              <RotateCcw className="h-4 w-4" />
              Сбросить
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          {quickFilters.map((item) => (
            <button
              className={`rounded-full px-4 py-2 text-sm font-medium transition ${
                filters.status === item.key
                  ? "bg-violet text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
              key={item.key}
              onClick={() => updateFilters({ status: item.key })}
              type="button"
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
          <label className="space-y-2 text-sm text-slate-500">
            <span className="inline-flex items-center gap-2 font-medium text-slate-600">
              <SlidersHorizontal className="h-4 w-4" />
              Дисциплина
            </span>
            <select
              className="flex h-11 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm text-slate-900 outline-none focus:border-violet/50 focus:ring-4 focus:ring-violet/10"
              onChange={(event) => updateFilters({ subjectId: event.target.value })}
              value={filters.subjectId}
            >
              <option value="">Все дисциплины</option>
              {subjects.map((subject) => (
                <option key={subject.id} value={subject.id}>
                  {subject.name}
                </option>
              ))}
            </select>
          </label>

          {user?.role !== "STUDENT" ? (
            <label className="space-y-2 text-sm text-slate-500">
              <span className="font-medium text-slate-600">Группа</span>
              <select
                className="flex h-11 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm text-slate-900 outline-none focus:border-violet/50 focus:ring-4 focus:ring-violet/10"
                onChange={(event) => updateFilters({ groupId: event.target.value })}
                value={filters.groupId}
              >
                <option value="">Все группы</option>
                {groups.map((group) => (
                  <option key={group.id} value={group.id}>
                    {group.name}
                  </option>
                ))}
              </select>
            </label>
          ) : null}

          {user?.role !== "STUDENT" ? (
            <label className="space-y-2 text-sm text-slate-500">
              <span className="font-medium text-slate-600">Студент</span>
              <select
                className="flex h-11 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm text-slate-900 outline-none focus:border-violet/50 focus:ring-4 focus:ring-violet/10"
                onChange={(event) => updateFilters({ studentId: event.target.value })}
                value={filters.studentId}
              >
                <option value="">Все студенты</option>
                {students.map((student) => (
                  <option key={student.id} value={student.id}>
                    {student.fullName}
                  </option>
                ))}
              </select>
            </label>
          ) : null}

          <label className="space-y-2 text-sm text-slate-500">
            <span className="font-medium text-slate-600">Сортировка</span>
            <select
              className="flex h-11 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm text-slate-900 outline-none focus:border-violet/50 focus:ring-4 focus:ring-violet/10"
              onChange={(event) =>
                updateFilters({ sortBy: event.target.value as FiltersState["sortBy"] })
              }
              value={filters.sortBy}
            >
              <option value="updatedAt">По обновлению</option>
              <option value="submittedAt">По дате отправки</option>
              <option value="title">По названию</option>
              <option value="status">По статусу</option>
            </select>
          </label>

          <label className="space-y-2 text-sm text-slate-500">
            <span className="font-medium text-slate-600">Порядок</span>
            <select
              className="flex h-11 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm text-slate-900 outline-none focus:border-violet/50 focus:ring-4 focus:ring-violet/10"
              onChange={(event) =>
                updateFilters({ sortOrder: event.target.value as FiltersState["sortOrder"] })
              }
              value={filters.sortOrder}
            >
              <option value="desc">Сначала новые</option>
              <option value="asc">Сначала старые</option>
            </select>
          </label>
        </div>
      </Card>

      {reportsLoading && reportsData ? (
        <PageLoader label="Обновляем список отчетов..." />
      ) : null}

      {error && reportsData ? (
        <ErrorState
          title="Не удалось обновить список"
          description={error}
          onRetry={() => void loadReports()}
          hints={[
            "Текущая таблица сохранена на экране, поэтому можно не терять контекст.",
            "Обычно помогает повторная загрузка или снятие самых узких фильтров."
          ]}
        />
      ) : null}

      {!reportsLoading && reports.length === 0 ? (
        <EmptyState
          title="Отчеты не найдены"
          description="Измените фильтры или загрузите первую работу, чтобы заполнить рабочий центр."
          hints={[
            "Попробуйте снять фильтр по группе, дисциплине или студенту.",
            user?.role === "STUDENT"
              ? "Если это ваш первый отчет, создайте отправку прямо из этого экрана."
              : "Если ожидаете новые работы, откройте учительскую очередь и проверьте поток по дисциплинам."
          ]}
          primaryAction={
            user?.role === "STUDENT"
              ? {
                  href: "/tasks",
                  label: "Открыть задания"
                }
              : {
                  href: "/teacher",
                  label: "Перейти в очередь проверки"
                }
          }
          secondaryAction={{
            label: "Сбросить фильтры",
            onClick: resetFilters
          }}
        />
      ) : null}

      {reports.length > 0 ? (
        <>
          <div className="grid gap-4 md:hidden">
            {reports.map((report) => {
              const deadline = getDeadlineMeta(report.task.deadline);

              return (
                <Card className="space-y-4" key={report.id}>
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <Link
                        className="line-clamp-2 text-base font-semibold text-navy transition hover:text-violet"
                        href={`/reports/${report.id}`}
                      >
                        {report.title}
                      </Link>
                      <p className="mt-1 text-sm text-slate-500">{report.task.subject.name}</p>
                    </div>
                    <ReportStatusBadge status={report.status} />
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-[20px] border border-slate-100 bg-slate-50 px-4 py-3">
                      <p className="text-xs uppercase tracking-[0.18em] text-slate-400">Задание</p>
                      <p className="mt-2 font-medium text-navy">{report.task.title}</p>
                    </div>
                    <div className="rounded-[20px] border border-slate-100 bg-slate-50 px-4 py-3">
                      <p className="text-xs uppercase tracking-[0.18em] text-slate-400">Преподаватель</p>
                      <p className="mt-2 font-medium text-navy">{report.task.subject.teacher.fullName}</p>
                    </div>
                    {user?.role !== "STUDENT" ? (
                      <div className="rounded-[20px] border border-slate-100 bg-slate-50 px-4 py-3">
                        <p className="text-xs uppercase tracking-[0.18em] text-slate-400">Студент</p>
                        <p className="mt-2 font-medium text-navy">{report.student.fullName}</p>
                      </div>
                    ) : null}
                    <div className="rounded-[20px] border border-slate-100 bg-slate-50 px-4 py-3">
                      <p className="text-xs uppercase tracking-[0.18em] text-slate-400">Дедлайн</p>
                      <p className="mt-2 font-medium text-navy">{formatShortDate(report.task.deadline)}</p>
                      <p
                        className={`mt-1 text-xs ${
                          deadline.tone === "danger"
                            ? "text-danger"
                            : deadline.tone === "warning"
                              ? "text-warning"
                              : "text-emerald-600"
                        }`}
                      >
                        {deadline.label}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 text-xs text-slate-400">
                    <span>Версий: {report.versions.length}</span>
                    <span>Комментариев: {report.comments.length}</span>
                    <span>Обновлен: {formatShortDate(report.updatedAt)}</span>
                  </div>
                </Card>
              );
            })}
          </div>

          <Card className="hidden overflow-hidden md:block">
            <div className="overflow-x-auto">
              <Table>
                <THead>
                  <TR>
                    <TH>Название</TH>
                    <TH>Задание</TH>
                    <TH>Дисциплина</TH>
                    {user?.role !== "STUDENT" ? <TH>Студент</TH> : null}
                    <TH>Преподаватель</TH>
                    <TH>Статус</TH>
                    <TH>Дедлайн</TH>
                    <TH>Обновлен</TH>
                  </TR>
                </THead>
                <TBody>
                  {reports.map((report) => {
                    const deadline = getDeadlineMeta(report.task.deadline);

                    return (
                      <TR key={report.id}>
                        <TD>
                          <Link
                            className="font-medium text-navy transition hover:text-violet"
                            href={`/reports/${report.id}`}
                          >
                            {report.title}
                          </Link>
                          <p className="mt-1 text-xs text-slate-400">
                            Версий: {report.versions.length} • Комментариев: {report.comments.length}
                          </p>
                        </TD>
                        <TD>{report.task.title}</TD>
                        <TD>{report.task.subject.name}</TD>
                        {user?.role !== "STUDENT" ? <TD>{report.student.fullName}</TD> : null}
                        <TD>{report.task.subject.teacher.fullName}</TD>
                        <TD>
                          <ReportStatusBadge status={report.status} />
                        </TD>
                        <TD>
                          <p className="font-medium text-navy">{formatShortDate(report.task.deadline)}</p>
                          <p
                            className={`mt-1 text-xs ${
                              deadline.tone === "danger"
                                ? "text-danger"
                                : deadline.tone === "warning"
                                  ? "text-warning"
                                  : "text-emerald-600"
                            }`}
                          >
                            {deadline.label}
                          </p>
                        </TD>
                        <TD>
                          <p className="font-medium text-navy">{formatShortDate(report.updatedAt)}</p>
                          <p className="mt-1 text-xs text-slate-400">
                            {REPORT_STATUS_LABELS[report.status]}
                          </p>
                        </TD>
                      </TR>
                    );
                  })}
                </TBody>
              </Table>
            </div>
          </Card>

          <PaginationControls
            itemLabel="отчетов"
            onPageChange={(page) => updateFilters({ page })}
            page={reportsData?.meta.page ?? 1}
            total={reportsData?.meta.total ?? 0}
            totalPages={reportsData?.meta.totalPages ?? 1}
          />
        </>
      ) : null}
    </div>
  );
}
