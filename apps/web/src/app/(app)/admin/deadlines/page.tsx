"use client";

import { useCallback, useDeferredValue, useEffect, useMemo, useState } from "react";
import { CalendarPlus2, Pencil, Search, Trash2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { EmptyState } from "@/components/common/empty-state";
import { ErrorState } from "@/components/common/error-state";
import { PageHeader } from "@/components/common/page-header";
import { PageLoader } from "@/components/common/page-loader";
import { PaginationControls } from "@/components/common/pagination-controls";
import { StatsCard } from "@/components/dashboard/stats-card";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import { getDeadlineBadgeClass, getDeadlineMeta } from "@/lib/deadline-utils";
import { formatDate } from "@/lib/utils";
import { useAuthStore } from "@/store/auth-store";
import type { Paginated, Subject, Task } from "@/types";

type DeadlineFilter = "" | "UPCOMING" | "DUE_SOON" | "OVERDUE";

type TaskForm = {
  title: string;
  description: string;
  requirements: string;
  subjectId: string;
  deadline: string;
  attachmentsText: string;
};

function toDateTimeLocal(value?: string) {
  if (!value) {
    return "";
  }

  const date = new Date(value);
  const offset = date.getTimezoneOffset() * 60 * 1000;
  const local = new Date(date.getTime() - offset);
  return local.toISOString().slice(0, 16);
}

function parseAttachments(value: string) {
  return value
    .split(/\n|,/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export default function AdminDeadlinesPage() {
  const currentUser = useAuthStore((state) => state.user);
  const [tasksData, setTasksData] = useState<Paginated<Task> | null>(null);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [search, setSearch] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("");
  const [deadlineFilter, setDeadlineFilter] = useState<DeadlineFilter>("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const deferredSearch = useDeferredValue(search);
  const { register, handleSubmit, reset, formState } = useForm<TaskForm>({
    mode: "onBlur",
    defaultValues: {
      title: "",
      description: "",
      requirements: "",
      subjectId: "",
      deadline: "",
      attachmentsText: ""
    }
  });

  const queryString = useMemo(() => {
    const query = new URLSearchParams({
      page: String(page),
      limit: "8"
    });

    if (deferredSearch.trim()) {
      query.set("search", deferredSearch.trim());
    }

    if (subjectFilter) {
      query.set("subjectId", subjectFilter);
    }

    if (deadlineFilter) {
      query.set("deadlineState", deadlineFilter);
    }

    return query.toString();
  }, [deadlineFilter, deferredSearch, page, subjectFilter]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const [tasksResponse, subjectsResponse] = await Promise.all([
        api.get<Paginated<Task>>(`/tasks?${queryString}`),
        api.get<Subject[]>("/subjects")
      ]);
      setTasksData(tasksResponse);
      setSubjects(subjectsResponse);
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : "Не удалось загрузить дедлайны"
      );
    } finally {
      setLoading(false);
    }
  }, [queryString]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const tasks = useMemo(() => tasksData?.items ?? [], [tasksData]);

  const stats = useMemo(() => {
    return {
      total: tasksData?.meta.total ?? 0,
      dueSoon: tasks.filter((task) => getDeadlineMeta(task.deadline).state === "DUE_SOON").length,
      overdue: tasks.filter((task) => getDeadlineMeta(task.deadline).state === "OVERDUE").length,
      reports: tasks.reduce((sum, task) => sum + (task._count?.reports ?? 0), 0)
    };
  }, [tasks, tasksData]);

  const openCreateDialog = () => {
    setEditingTask(null);
    reset({
      title: "",
      description: "",
      requirements: "",
      subjectId: subjects[0]?.id ?? "",
      deadline: "",
      attachmentsText: ""
    });
    setOpen(true);
  };

  const openEditDialog = (task: Task) => {
    setEditingTask(task);
    reset({
      title: task.title,
      description: task.description,
      requirements: task.requirements ?? "",
      subjectId: task.subject.id,
      deadline: toDateTimeLocal(task.deadline),
      attachmentsText: task.attachments.join("\n")
    });
    setOpen(true);
  };

  const onSubmit = handleSubmit(async (values) => {
    setSaving(true);

    const payload = {
      title: values.title.trim(),
      description: values.description.trim(),
      requirements: values.requirements.trim(),
      subjectId: values.subjectId,
      deadline: new Date(values.deadline).toISOString(),
      attachments: parseAttachments(values.attachmentsText)
    };

    try {
      if (editingTask) {
        await api.patch<Task>(`/tasks/${editingTask.id}`, payload);
        toast.success("Дедлайн обновлен");
      } else {
        await api.post<Task>("/tasks", payload);
        toast.success("Дедлайн создан");
      }

      setOpen(false);
      setEditingTask(null);
      setPage(1);
      void loadData();
    } catch (requestError) {
      toast.error(
        requestError instanceof Error ? requestError.message : "Не удалось сохранить дедлайн"
      );
    } finally {
      setSaving(false);
    }
  });

  const handleDelete = async (task: Task) => {
    const confirmed = window.confirm(
      `Удалить дедлайн "${task.title}"? Удаление заблокируется, если по нему уже есть отчеты.`
    );

    if (!confirmed) {
      return;
    }

    try {
      await api.delete(`/tasks/${task.id}`);
      toast.success("Дедлайн удален");
      void loadData();
    } catch (requestError) {
      toast.error(
        requestError instanceof Error ? requestError.message : "Не удалось удалить дедлайн"
      );
    }
  };

  if (currentUser?.role !== "ADMIN") {
    return (
      <EmptyState
        title="Недостаточно прав"
        description="Раздел управления дедлайнами доступен только администраторам."
      />
    );
  }

  if (loading && !tasksData) {
    return <PageLoader label="Собираем сетку дедлайнов и заданий..." />;
  }

  if (error && !tasksData) {
    return (
      <ErrorState
        title="Не удалось загрузить дедлайны"
        description={error}
        onRetry={() => void loadData()}
      />
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Дедлайны и задания"
        description="Сроки, задания и нагрузка по предметам."
        action={
          <Dialog
            onOpenChange={(nextOpen) => {
              setOpen(nextOpen);

              if (!nextOpen) {
                setEditingTask(null);
              }
            }}
            open={open}
          >
            <DialogTrigger asChild>
              <Button data-testid="create-deadline-button" onClick={openCreateDialog}>
                <CalendarPlus2 className="h-4 w-4" />
                Новый дедлайн
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>
                  {editingTask ? "Редактирование дедлайна" : "Новый дедлайн"}
                </DialogTitle>
                <DialogDescription>
                  Задайте контекст, срок сдачи и материалы. После сохранения задание сразу попадет в
                  LMS-поток студентов и преподавателя.
                </DialogDescription>
              </DialogHeader>
              <form className="space-y-4" onSubmit={onSubmit}>
                <div className="space-y-2">
                  <Input
                    data-testid="deadline-title-input"
                    placeholder="Название задания"
                    {...register("title", {
                      required: "Введите название задания",
                      minLength: {
                        value: 3,
                        message: "Слишком короткое название"
                      }
                    })}
                  />
                  {formState.errors.title ? (
                    <p className="text-sm text-danger">{formState.errors.title.message}</p>
                  ) : null}
                </div>
                <div className="space-y-2">
                  <Textarea
                    placeholder="Описание работы, ожидаемый результат, обязательные разделы"
                    rows={4}
                    {...register("description", {
                      required: "Введите описание",
                      minLength: {
                        value: 10,
                        message: "Описание слишком короткое"
                      }
                    })}
                  />
                  {formState.errors.description ? (
                    <p className="text-sm text-danger">{formState.errors.description.message}</p>
                  ) : null}
                </div>
                <div className="space-y-2">
                  <Textarea
                    placeholder="Требования: формат, ГОСТ, структура, критерии оценки"
                    rows={3}
                    {...register("requirements")}
                  />
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <select
                      className="flex h-11 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm outline-none transition focus:border-violet/50 focus:ring-4 focus:ring-violet/10"
                      data-testid="deadline-subject-select"
                      {...register("subjectId", { required: "Выберите дисциплину" })}
                    >
                      <option value="">Выберите дисциплину</option>
                      {subjects.map((subject) => (
                        <option key={subject.id} value={subject.id}>
                          {subject.name} • {subject.teacher.fullName}
                        </option>
                      ))}
                    </select>
                    {formState.errors.subjectId ? (
                      <p className="text-sm text-danger">{formState.errors.subjectId.message}</p>
                    ) : null}
                  </div>
                  <div className="space-y-2">
                    <Input
                      data-testid="deadline-date-input"
                      type="datetime-local"
                      {...register("deadline", { required: "Укажите дату и время дедлайна" })}
                    />
                    {formState.errors.deadline ? (
                      <p className="text-sm text-danger">{formState.errors.deadline.message}</p>
                    ) : null}
                  </div>
                </div>
                <div className="space-y-2">
                  <Textarea
                    placeholder="Вложения, по одному в строке или через запятую"
                    rows={3}
                    {...register("attachmentsText")}
                  />
                  <p className="text-xs text-slate-400">
                    Например: `brief.pdf`, `template.docx`, `checklist.xlsx`
                  </p>
                </div>
                <Button className="w-full" disabled={saving} type="submit">
                  {saving
                    ? "Сохраняем..."
                    : editingTask
                      ? "Сохранить изменения"
                      : "Создать дедлайн"}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        }
      />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatsCard accent="#123A72" label="Всего дедлайнов" value={stats.total} />
        <StatsCard accent="#2158A8" label="Отчетов в потоке" value={stats.reports} />
        <StatsCard accent="#D1A72A" label="Скоро сдача" value={stats.dueSoon} />
        <StatsCard accent="#B65442" label="Просрочено" value={stats.overdue} />
      </div>

      <Card className="space-y-4">
        <div className="grid gap-3 xl:grid-cols-[1.15fr_0.85fr_0.85fr]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              className="pl-11"
              data-testid="deadlines-search-input"
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Поиск по названию, описанию или требованиям..."
              value={search}
            />
          </div>
          <select
            className="flex h-11 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm outline-none transition focus:border-violet/50 focus:ring-4 focus:ring-violet/10"
            onChange={(event) => {
              setSubjectFilter(event.target.value);
              setPage(1);
            }}
            value={subjectFilter}
          >
            <option value="">Все дисциплины</option>
            {subjects.map((subject) => (
              <option key={subject.id} value={subject.id}>
                {subject.name}
              </option>
            ))}
          </select>
          <select
            className="flex h-11 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm outline-none transition focus:border-violet/50 focus:ring-4 focus:ring-violet/10"
            onChange={(event) => {
              setDeadlineFilter(event.target.value as DeadlineFilter);
              setPage(1);
            }}
            value={deadlineFilter}
          >
            <option value="">Все статусы</option>
            <option value="UPCOMING">Планово</option>
            <option value="DUE_SOON">Скоро сдача</option>
            <option value="OVERDUE">Просрочено</option>
          </select>
        </div>
      </Card>

      {loading ? <PageLoader label="Обновляем сетку дедлайнов..." /> : null}

      {tasks.length ? (
        <>
          <div className="grid gap-4 lg:hidden">
            {tasks.map((task) => {
              const deadlineMeta = getDeadlineMeta(task.deadline);

              return (
                <Card className="space-y-4" key={task.id}>
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <CardTitle>{task.title}</CardTitle>
                      <CardDescription className="mt-2">
                        {task.subject.name} • {task.subject.teacher.fullName}
                      </CardDescription>
                    </div>
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${getDeadlineBadgeClass(deadlineMeta.tone)}`}
                    >
                      {deadlineMeta.label}
                    </span>
                  </div>
                  <p className="text-sm text-slate-500">{task.description}</p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-[20px] border border-slate-100 bg-slate-50 px-4 py-3">
                      <p className="text-xs uppercase tracking-[0.2em] text-slate-400">Срок</p>
                      <p className="mt-2 font-medium text-navy">{formatDate(task.deadline)}</p>
                    </div>
                    <div className="rounded-[20px] border border-slate-100 bg-slate-50 px-4 py-3">
                      <p className="text-xs uppercase tracking-[0.2em] text-slate-400">Отчеты</p>
                      <p className="mt-2 font-medium text-navy">{task._count?.reports ?? 0}</p>
                    </div>
                  </div>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Button data-testid={`deadline-edit-${task.id}`} onClick={() => openEditDialog(task)} variant="secondary">
                      <Pencil className="h-4 w-4" />
                      Изменить
                    </Button>
                    <Button data-testid={`deadline-delete-${task.id}`} onClick={() => void handleDelete(task)} variant="danger">
                      <Trash2 className="h-4 w-4" />
                      Удалить
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>

          <Card className="hidden overflow-hidden lg:block">
            <div className="overflow-x-auto">
              <Table>
                <THead>
                  <TR>
                    <TH>Задание</TH>
                    <TH>Дисциплина</TH>
                    <TH>Преподаватель</TH>
                    <TH>Дедлайн</TH>
                    <TH>Отчеты</TH>
                    <TH />
                  </TR>
                </THead>
                <TBody>
                  {tasks.map((task) => {
                    const deadlineMeta = getDeadlineMeta(task.deadline);

                    return (
                      <TR key={task.id}>
                        <TD>
                          <div>
                            <p className="font-medium text-navy">{task.title}</p>
                            <p className="mt-1 max-w-[280px] text-xs text-slate-500">
                              {task.description}
                            </p>
                          </div>
                        </TD>
                        <TD>{task.subject.name}</TD>
                        <TD>{task.subject.teacher.fullName}</TD>
                        <TD>
                          <div className="space-y-2">
                            <p>{formatDate(task.deadline)}</p>
                            <span
                              className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${getDeadlineBadgeClass(deadlineMeta.tone)}`}
                            >
                              {deadlineMeta.label}
                            </span>
                          </div>
                        </TD>
                        <TD>{task._count?.reports ?? 0}</TD>
                        <TD>
                          <div className="flex items-center justify-end gap-2">
                            <Button data-testid={`deadline-edit-${task.id}`} onClick={() => openEditDialog(task)} size="sm" variant="secondary">
                              <Pencil className="h-4 w-4" />
                              Изменить
                            </Button>
                            <Button
                              data-testid={`deadline-delete-${task.id}`}
                              onClick={() => void handleDelete(task)}
                              size="sm"
                              variant="danger"
                            >
                              <Trash2 className="h-4 w-4" />
                              Удалить
                            </Button>
                          </div>
                        </TD>
                      </TR>
                    );
                  })}
                </TBody>
              </Table>
            </div>
          </Card>

          {tasksData ? (
            <PaginationControls
              itemLabel="дедлайнов"
              onPageChange={setPage}
              page={tasksData.meta.page}
              total={tasksData.meta.total}
              totalPages={tasksData.meta.totalPages}
            />
          ) : null}
        </>
      ) : (
        <EmptyState
          title="Дедлайны не найдены"
          description="Измените фильтры поиска или создайте новое задание через кнопку в заголовке."
        />
      )}
    </div>
  );
}
