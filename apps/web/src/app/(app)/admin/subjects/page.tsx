"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { BookPlus, GraduationCap, Pencil, Search, Trash2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { EmptyState } from "@/components/common/empty-state";
import { ErrorState } from "@/components/common/error-state";
import { PageHeader } from "@/components/common/page-header";
import { PageLoader } from "@/components/common/page-loader";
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
import { useAuthStore } from "@/store/auth-store";
import type { Paginated, Subject, User } from "@/types";

type SubjectForm = {
  name: string;
  description: string;
  teacherId: string;
};

export default function AdminSubjectsPage() {
  const user = useAuthStore((state) => state.user);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [teachers, setTeachers] = useState<User[]>([]);
  const [search, setSearch] = useState("");
  const [teacherFilter, setTeacherFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const { register, handleSubmit, reset, formState } = useForm<SubjectForm>({
    mode: "onBlur",
    defaultValues: {
      name: "",
      description: "",
      teacherId: ""
    }
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const [subjectsData, teachersData] = await Promise.all([
        api.get<Subject[]>("/subjects"),
        api.get<Paginated<User>>("/users?role=TEACHER&limit=50")
      ]);
      setSubjects(subjectsData);
      setTeachers(teachersData.items);
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : "Не удалось загрузить дисциплины"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredSubjects = useMemo(() => {
    const query = search.trim().toLowerCase();

    return subjects.filter((subject) => {
      const matchesQuery =
        !query ||
        subject.name.toLowerCase().includes(query) ||
        subject.teacher.fullName.toLowerCase().includes(query) ||
        (subject.description ?? "").toLowerCase().includes(query);
      const matchesTeacher = !teacherFilter || subject.teacher.id === teacherFilter;

      return matchesQuery && matchesTeacher;
    });
  }, [search, subjects, teacherFilter]);

  const stats = useMemo(() => {
    const totalTasks = subjects.reduce((sum, subject) => sum + (subject._count?.tasks ?? 0), 0);

    return {
      totalSubjects: subjects.length,
      totalTeachers: new Set(subjects.map((subject) => subject.teacher.id)).size,
      totalTasks,
      withoutDescription: subjects.filter((subject) => !subject.description?.trim()).length
    };
  }, [subjects]);

  const openCreateDialog = () => {
    setEditingSubject(null);
    reset({
      name: "",
      description: "",
      teacherId: teachers[0]?.id ?? ""
    });
    setOpen(true);
  };

  const openEditDialog = (subject: Subject) => {
    setEditingSubject(subject);
    reset({
      name: subject.name,
      description: subject.description ?? "",
      teacherId: subject.teacher.id
    });
    setOpen(true);
  };

  const onSubmit = handleSubmit(async (values) => {
    setSaving(true);

    const payload = {
      ...values,
      description: values.description.trim()
    };

    try {
      if (editingSubject) {
        await api.patch<Subject>(`/subjects/${editingSubject.id}`, payload);
        toast.success("Дисциплина обновлена");
      } else {
        await api.post<Subject>("/subjects", payload);
        toast.success("Дисциплина создана");
      }

      setOpen(false);
      setEditingSubject(null);
      void loadData();
    } catch (requestError) {
      toast.error(
        requestError instanceof Error ? requestError.message : "Не удалось сохранить дисциплину"
      );
    } finally {
      setSaving(false);
    }
  });

  const handleDelete = async (subject: Subject) => {
    const confirmed = window.confirm(
      `Удалить дисциплину "${subject.name}"? Это возможно только если к ней не привязаны дедлайны.`
    );

    if (!confirmed) {
      return;
    }

    try {
      await api.delete(`/subjects/${subject.id}`);
      toast.success("Дисциплина удалена");
      void loadData();
    } catch (requestError) {
      toast.error(
        requestError instanceof Error
          ? requestError.message
          : "Не удалось удалить дисциплину"
      );
    }
  };

  if (user?.role !== "ADMIN") {
    return (
      <EmptyState
        title="Недостаточно прав"
        description="Раздел управления дисциплинами доступен только администраторам."
      />
    );
  }

  if (loading && !subjects.length) {
    return <PageLoader label="Формируем реестр дисциплин..." />;
  }

  if (error && !subjects.length) {
    return (
      <ErrorState
        title="Не удалось загрузить дисциплины"
        description={error}
        onRetry={() => void loadData()}
      />
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Дисциплины"
        description="Преподаватели, описания и карта предметов."
        action={
          <Dialog
            onOpenChange={(nextOpen) => {
              setOpen(nextOpen);

              if (!nextOpen) {
                setEditingSubject(null);
              }
            }}
            open={open}
          >
            <DialogTrigger asChild>
              <Button data-testid="create-subject-button" onClick={openCreateDialog}>
                <BookPlus className="h-4 w-4" />
                Добавить дисциплину
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>
                  {editingSubject ? "Редактирование дисциплины" : "Новая дисциплина"}
                </DialogTitle>
                <DialogDescription>
                  Закрепите преподавателя и зафиксируйте описание, чтобы дедлайны и отчеты сразу
                  получили корректный контекст.
                </DialogDescription>
              </DialogHeader>
              <form className="space-y-4" onSubmit={onSubmit}>
                <div className="space-y-2">
                  <Input
                    data-testid="subject-name-input"
                    placeholder="Название дисциплины"
                    {...register("name", {
                      required: "Введите название дисциплины",
                      minLength: {
                        value: 2,
                        message: "Слишком короткое название"
                      }
                    })}
                  />
                  {formState.errors.name ? (
                    <p className="text-sm text-danger">{formState.errors.name.message}</p>
                  ) : null}
                </div>
                <div className="space-y-2">
                  <Textarea
                    placeholder="Краткое описание программы, формата и ожиданий по отчетности"
                    rows={4}
                    {...register("description")}
                  />
                  {formState.errors.description ? (
                    <p className="text-sm text-danger">{formState.errors.description.message}</p>
                  ) : null}
                </div>
                <div className="space-y-2">
                  <select
                    className="flex h-11 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm outline-none transition focus:border-violet/50 focus:ring-4 focus:ring-violet/10"
                    data-testid="subject-teacher-select"
                    {...register("teacherId", { required: "Выберите преподавателя" })}
                  >
                    <option value="">Выберите преподавателя</option>
                    {teachers.map((teacher) => (
                      <option key={teacher.id} value={teacher.id}>
                        {teacher.fullName}
                      </option>
                    ))}
                  </select>
                  {formState.errors.teacherId ? (
                    <p className="text-sm text-danger">{formState.errors.teacherId.message}</p>
                  ) : null}
                </div>
                <Button className="w-full" disabled={saving} type="submit">
                  {saving
                    ? "Сохраняем..."
                    : editingSubject
                      ? "Сохранить изменения"
                      : "Создать дисциплину"}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        }
      />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatsCard accent="#123A72" label="Всего дисциплин" value={stats.totalSubjects} />
        <StatsCard accent="#2158A8" label="Преподавателей задействовано" value={stats.totalTeachers} />
        <StatsCard accent="#3F7E6B" label="Создано дедлайнов" value={stats.totalTasks} />
        <StatsCard accent="#D1A72A" label="Без описания" value={stats.withoutDescription} />
      </div>

      <Card className="space-y-4">
        <div className="grid gap-3 xl:grid-cols-[1.15fr_0.85fr]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              className="pl-11"
              data-testid="subjects-search-input"
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Поиск по дисциплине, преподавателю или описанию..."
              value={search}
            />
          </div>
          <select
            className="flex h-11 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm outline-none transition focus:border-violet/50 focus:ring-4 focus:ring-violet/10"
            onChange={(event) => setTeacherFilter(event.target.value)}
            value={teacherFilter}
          >
            <option value="">Все преподаватели</option>
            {teachers.map((teacher) => (
              <option key={teacher.id} value={teacher.id}>
                {teacher.fullName}
              </option>
            ))}
          </select>
        </div>
      </Card>

      {loading ? <PageLoader label="Обновляем каталог дисциплин..." /> : null}

      {filteredSubjects.length ? (
        <>
          <div className="grid gap-4 lg:hidden">
            {filteredSubjects.map((subject) => (
              <Card className="space-y-4" key={subject.id}>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <CardTitle>{subject.name}</CardTitle>
                    <CardDescription className="mt-2">
                      {subject.description?.trim() || "Описание еще не добавлено"}
                    </CardDescription>
                  </div>
                  <span className="rounded-full bg-violet/10 px-3 py-1 text-xs font-semibold text-violet">
                    {subject._count?.tasks ?? 0} дедлайнов
                  </span>
                </div>
                <div className="rounded-[22px] border border-slate-100 bg-slate-50 px-4 py-3">
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">
                    Преподаватель
                  </p>
                  <p className="mt-2 font-medium text-navy">{subject.teacher.fullName}</p>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Button data-testid={`subject-edit-${subject.id}`} onClick={() => openEditDialog(subject)} variant="secondary">
                    <Pencil className="h-4 w-4" />
                    Изменить
                  </Button>
                  <Button data-testid={`subject-delete-${subject.id}`} onClick={() => void handleDelete(subject)} variant="danger">
                    <Trash2 className="h-4 w-4" />
                    Удалить
                  </Button>
                </div>
              </Card>
            ))}
          </div>

          <Card className="hidden overflow-hidden lg:block">
            <div className="overflow-x-auto">
              <Table>
                <THead>
                  <TR>
                    <TH>Дисциплина</TH>
                    <TH>Преподаватель</TH>
                    <TH>Описание</TH>
                    <TH>Дедлайны</TH>
                    <TH />
                  </TR>
                </THead>
                <TBody>
                  {filteredSubjects.map((subject) => (
                    <TR key={subject.id}>
                      <TD className="font-medium text-navy">{subject.name}</TD>
                      <TD>
                        <div className="inline-flex items-center gap-2 rounded-full bg-navy/5 px-3 py-1 text-xs font-semibold text-navy">
                          <GraduationCap className="h-3.5 w-3.5" />
                          {subject.teacher.fullName}
                        </div>
                      </TD>
                      <TD className="max-w-[360px] text-slate-500">
                        {subject.description?.trim() || "Описание пока не заполнено"}
                      </TD>
                      <TD>{subject._count?.tasks ?? 0}</TD>
                      <TD>
                        <div className="flex items-center justify-end gap-2">
                          <Button data-testid={`subject-edit-${subject.id}`} onClick={() => openEditDialog(subject)} size="sm" variant="secondary">
                            <Pencil className="h-4 w-4" />
                            Изменить
                          </Button>
                          <Button
                            data-testid={`subject-delete-${subject.id}`}
                            onClick={() => void handleDelete(subject)}
                            size="sm"
                            variant="danger"
                          >
                            <Trash2 className="h-4 w-4" />
                            Удалить
                          </Button>
                        </div>
                      </TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            </div>
          </Card>
        </>
      ) : (
        <EmptyState
          title="Дисциплины не найдены"
          description="Попробуйте изменить фильтры или создайте новую дисциплину через кнопку в заголовке."
        />
      )}
    </div>
  );
}
