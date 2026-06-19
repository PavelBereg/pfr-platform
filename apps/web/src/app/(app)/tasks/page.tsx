"use client";

import Link from "next/link";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { CalendarDays, Clock3, Search } from "lucide-react";

import { EmptyState } from "@/components/common/empty-state";
import { ErrorState } from "@/components/common/error-state";
import { PageHeader } from "@/components/common/page-header";
import { PageLoader } from "@/components/common/page-loader";
import { StatsCard } from "@/components/dashboard/stats-card";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";
import { getDeadlineBadgeClass, getDeadlineMeta } from "@/lib/deadline-utils";
import { formatDate } from "@/lib/utils";
import type { Paginated, Task } from "@/types";

type TaskFilter = "ALL" | "UPCOMING" | "DUE_SOON" | "OVERDUE";

const filterLabels: Record<TaskFilter, string> = {
  ALL: "Все",
  UPCOMING: "Планово",
  DUE_SOON: "Скоро сдача",
  OVERDUE: "Просрочено"
};

export default function TasksPage() {
  const [tasksData, setTasksData] = useState<Paginated<Task> | null>(null);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<TaskFilter>("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const deferredSearch = useDeferredValue(search);

  const queryString = useMemo(() => {
    const query = new URLSearchParams({
      page: "1",
      limit: "50"
    });

    if (deferredSearch.trim()) {
      query.set("search", deferredSearch.trim());
    }

    if (filter !== "ALL") {
      query.set("deadlineState", filter);
    }

    return query.toString();
  }, [deferredSearch, filter]);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError(null);

      try {
        setTasksData(await api.get<Paginated<Task>>(`/tasks?${queryString}`));
      } catch (requestError) {
        setError(requestError instanceof Error ? requestError.message : "Не удалось загрузить задания");
      } finally {
        setLoading(false);
      }
    };

    void load();
  }, [queryString]);

  const tasks = useMemo(() => tasksData?.items ?? [], [tasksData]);
  const selectedTask = useMemo(
    () => tasks.find((task) => task.id === selectedTaskId) ?? tasks[0] ?? null,
    [selectedTaskId, tasks]
  );

  useEffect(() => {
    if (selectedTask) {
      setSelectedTaskId(selectedTask.id);
    }
  }, [selectedTask]);

  const stats = useMemo(
    () => ({
      total: tasks.length,
      dueSoon: tasks.filter((task) => getDeadlineMeta(task.deadline).state === "DUE_SOON").length,
      overdue: tasks.filter((task) => getDeadlineMeta(task.deadline).state === "OVERDUE").length,
      reports: tasks.reduce((sum, task) => sum + (task._count?.reports ?? 0), 0)
    }),
    [tasks]
  );

  if (loading && !tasksData) {
    return <PageLoader label="Подготавливаем ленту заданий..." />;
  }

  if (error && !tasksData) {
    return (
      <ErrorState
        title="Не удалось загрузить задания"
        description={error}
        hints={[
          "Проверьте, доступны ли дедлайны по вашей роли и не истекла ли сессия.",
          "Если ошибка повторяется, вернитесь к дашборду и откройте модуль еще раз."
        ]}
        secondaryAction={{
          href: "/dashboard",
          label: "На главную"
        }}
      />
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Задания"
        description="Актуальные задания и дедлайны."
        action={
          <Link href="/calendar">
            <Button variant="secondary">
              <CalendarDays className="h-4 w-4" />
              Календарь дедлайнов
            </Button>
          </Link>
        }
      />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatsCard accent="#2158A8" label="Заданий в выборке" value={stats.total} />
        <StatsCard accent="#D1A72A" label="Скоро сдача" value={stats.dueSoon} />
        <StatsCard accent="#B65442" label="Просрочено" value={stats.overdue} />
        <StatsCard accent="#123A72" label="Всего отправок" value={stats.reports} />
      </div>

      <Card className="space-y-4">
        <div className="relative max-w-xl">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            className="pl-11"
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Поиск по названию, описанию или дисциплине..."
            value={search}
          />
        </div>

        <div className="flex flex-wrap gap-3">
          {(Object.keys(filterLabels) as TaskFilter[]).map((value) => (
            <button
              className={`rounded-full px-4 py-2 text-sm font-medium transition ${
                filter === value
                  ? "bg-violet text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
              key={value}
              onClick={() => setFilter(value)}
              type="button"
            >
              {filterLabels[value]}
            </button>
          ))}
        </div>
      </Card>

      {loading && tasksData ? <PageLoader label="Обновляем задания..." /> : null}

      {tasks.length === 0 ? (
        <EmptyState
          title="Задания не найдены"
          description="Смените фильтр или сбросьте поиск."
          primaryAction={{
            href: "/calendar",
            label: "Открыть календарь"
          }}
          secondaryAction={{
            label: "Показать все задания",
            onClick: () => {
              setSearch("");
              setFilter("ALL");
            }
          }}
        />
      ) : (
        <div className="grid gap-5 xl:grid-cols-[0.95fr_1.05fr]">
          <Card>
            <div className="mb-5 flex items-center justify-between">
              <div>
                <CardTitle>Лента заданий</CardTitle>
                <CardDescription>
                  Выберите карточку слева, чтобы открыть подробный бриф и требования.
                </CardDescription>
              </div>
            </div>
            <div className="space-y-4">
              {tasks.map((task) => {
                const deadlineMeta = getDeadlineMeta(task.deadline);

                return (
                  <button
                    className={`w-full rounded-[24px] border p-5 text-left transition ${
                      selectedTask?.id === task.id
                        ? "border-violet bg-violet/5"
                        : "border-slate-100 bg-slate-50 hover:border-violet/30"
                    }`}
                    key={task.id}
                    onClick={() => setSelectedTaskId(task.id)}
                    type="button"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="font-semibold text-navy">{task.title}</p>
                        <p className="mt-1 text-sm text-slate-500">{task.subject.name}</p>
                      </div>
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${getDeadlineBadgeClass(deadlineMeta.tone)}`}
                      >
                        {deadlineMeta.label}
                      </span>
                    </div>
                    <p className="mt-4 text-sm text-slate-500">{task.description}</p>
                    <div className="mt-4 flex items-center gap-2 text-xs text-slate-400">
                      <Clock3 className="h-4 w-4" />
                      Дедлайн: {formatDate(task.deadline)}
                    </div>
                  </button>
                );
              })}
            </div>
          </Card>

          <Card>
            {selectedTask ? (
              <>
                <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                  <div>
                    <CardTitle>{selectedTask.title}</CardTitle>
                    <CardDescription>
                      {selectedTask.subject.name} • {selectedTask.subject.teacher.fullName}
                    </CardDescription>
                  </div>
                  <span
                    className={`w-fit rounded-full px-3 py-1 text-xs font-semibold ${getDeadlineBadgeClass(getDeadlineMeta(selectedTask.deadline).tone)}`}
                  >
                    {getDeadlineMeta(selectedTask.deadline).label}
                  </span>
                </div>

                <div className="mt-6 space-y-5">
                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="rounded-[24px] bg-slate-50 p-5">
                      <p className="text-sm text-slate-400">Дедлайн</p>
                      <p className="mt-2 text-lg font-semibold text-navy">{formatDate(selectedTask.deadline)}</p>
                      <p className="mt-2 text-sm text-slate-500">{getDeadlineMeta(selectedTask.deadline).description}</p>
                    </div>
                    <div className="rounded-[24px] bg-slate-50 p-5">
                      <p className="text-sm text-slate-400">Отправок по задаче</p>
                      <p className="mt-2 text-lg font-semibold text-navy">{selectedTask._count?.reports ?? 0}</p>
                      <p className="mt-2 text-sm text-slate-500">Метрика помогает быстро оценить активность по дисциплине.</p>
                    </div>
                  </div>

                  <div>
                    <p className="text-sm font-semibold text-navy">Описание</p>
                    <p className="mt-2 text-sm leading-6 text-slate-600">{selectedTask.description}</p>
                  </div>

                  <div>
                    <p className="text-sm font-semibold text-navy">Требования</p>
                    <p className="mt-2 text-sm leading-6 text-slate-600">
                      {selectedTask.requirements ?? "Требования будут добавлены преподавателем."}
                    </p>
                  </div>

                  <div>
                    <p className="text-sm font-semibold text-navy">Материалы</p>
                    <div className="mt-3 grid gap-3">
                      {selectedTask.attachments.length > 0 ? (
                        selectedTask.attachments.map((file) => (
                          <div
                            className="rounded-2xl border border-slate-100 bg-slate-50 px-4 py-3 text-sm text-slate-600"
                            key={file}
                          >
                            {file}
                          </div>
                        ))
                      ) : (
                        <div className="rounded-2xl border border-dashed border-slate-200 px-4 py-4 text-sm text-slate-500">
                          Вложения пока не добавлены. Можно ориентироваться на описание и требования выше.
                        </div>
                      )}
                    </div>
                  </div>

                  <Link
                    href={`/reports?upload=1&taskId=${selectedTask.id}&draftTitle=${encodeURIComponent(selectedTask.title)}`}
                  >
                    <Button>Сдать отчет по заданию</Button>
                  </Link>
                </div>
              </>
            ) : (
              <div className="text-sm text-slate-500">Нет доступных заданий.</div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
