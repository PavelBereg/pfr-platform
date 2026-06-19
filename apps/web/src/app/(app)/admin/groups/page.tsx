"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { FolderPlus, Pencil, Search, Trash2, Users2 } from "lucide-react";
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
import { api } from "@/lib/api";
import { formatDate } from "@/lib/utils";
import { useAuthStore } from "@/store/auth-store";
import type { Group } from "@/types";

type GroupForm = {
  name: string;
};

export default function AdminGroupsPage() {
  const user = useAuthStore((state) => state.user);
  const [groups, setGroups] = useState<Group[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editingGroup, setEditingGroup] = useState<Group | null>(null);
  const { register, handleSubmit, reset, formState } = useForm<GroupForm>({
    mode: "onBlur",
    defaultValues: {
      name: ""
    }
  });

  const loadGroups = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      setGroups(await api.get<Group[]>("/groups"));
    } catch (requestError) {
      setError(
        requestError instanceof Error ? requestError.message : "Не удалось загрузить группы"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadGroups();
  }, [loadGroups]);

  const filteredGroups = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) {
      return groups;
    }

    return groups.filter((group) => group.name.toLowerCase().includes(query));
  }, [groups, search]);

  const stats = useMemo(() => {
    const totalStudents = groups.reduce((sum, group) => sum + (group._count?.users ?? 0), 0);
    const emptyGroups = groups.filter((group) => (group._count?.users ?? 0) === 0).length;

    return {
      totalGroups: groups.length,
      totalStudents,
      emptyGroups,
      avgStudents: groups.length ? Math.round(totalStudents / groups.length) : 0
    };
  }, [groups]);

  const openCreateDialog = () => {
    setEditingGroup(null);
    reset({ name: "" });
    setOpen(true);
  };

  const openEditDialog = (group: Group) => {
    setEditingGroup(group);
    reset({ name: group.name });
    setOpen(true);
  };

  const onSubmit = handleSubmit(async (values) => {
    setSaving(true);

    try {
      if (editingGroup) {
        await api.patch<Group>(`/groups/${editingGroup.id}`, values);
        toast.success("Группа обновлена");
      } else {
        await api.post<Group>("/groups", values);
        toast.success("Группа создана");
      }

      setOpen(false);
      setEditingGroup(null);
      reset({ name: "" });
      void loadGroups();
    } catch (requestError) {
      toast.error(
        requestError instanceof Error ? requestError.message : "Не удалось сохранить группу"
      );
    } finally {
      setSaving(false);
    }
  });

  const handleDelete = async (group: Group) => {
    const confirmed = window.confirm(
      `Удалить группу "${group.name}"? Действие сработает только если в ней нет студентов.`
    );

    if (!confirmed) {
      return;
    }

    try {
      await api.delete(`/groups/${group.id}`);
      toast.success("Группа удалена");
      void loadGroups();
    } catch (requestError) {
      toast.error(
        requestError instanceof Error ? requestError.message : "Не удалось удалить группу"
      );
    }
  };

  if (user?.role !== "ADMIN") {
    return (
      <EmptyState
        title="Недостаточно прав"
        description="Раздел управления группами доступен только администраторам."
      />
    );
  }

  if (loading && !groups.length) {
    return <PageLoader label="Собираем структуру учебных групп..." />;
  }

  if (error && !groups.length) {
    return (
      <ErrorState
        title="Не удалось загрузить группы"
        description={error}
        onRetry={() => void loadGroups()}
      />
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Группы"
        description="Структура учебных групп."
        action={
          <Dialog
            onOpenChange={(nextOpen) => {
              setOpen(nextOpen);

              if (!nextOpen) {
                setEditingGroup(null);
              }
            }}
            open={open}
          >
            <DialogTrigger asChild>
              <Button data-testid="create-group-button" onClick={openCreateDialog}>
                <FolderPlus className="h-4 w-4" />
                Добавить группу
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>
                  {editingGroup ? "Редактирование группы" : "Новая учебная группа"}
                </DialogTitle>
                <DialogDescription>
                  Используйте короткое и понятное имя, например `ИС-21` или `ПИ-31`.
                </DialogDescription>
              </DialogHeader>
              <form className="space-y-4" onSubmit={onSubmit}>
                <div className="space-y-2">
                  <Input
                    data-testid="group-name-input"
                    placeholder="Название группы"
                    {...register("name", {
                      required: "Введите название группы",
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
                <Button className="w-full" disabled={saving} type="submit">
                  {saving
                    ? "Сохраняем..."
                    : editingGroup
                      ? "Сохранить изменения"
                      : "Создать группу"}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        }
      />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatsCard accent="#123A72" label="Всего групп" value={stats.totalGroups} />
        <StatsCard accent="#2158A8" label="Студентов в группах" value={stats.totalStudents} />
        <StatsCard accent="#3F7E6B" label="Средняя загрузка" value={stats.avgStudents} />
        <StatsCard accent="#D1A72A" label="Пустых групп" value={stats.emptyGroups} />
      </div>

      <Card className="space-y-4">
        <div className="grid gap-3 xl:grid-cols-[1.2fr_0.8fr]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              className="pl-11"
              data-testid="groups-search-input"
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Поиск по названию группы..."
              value={search}
            />
          </div>
          <div className="rounded-[22px] border border-violet/10 bg-violet/5 px-4 py-3 text-sm text-slate-600">
            Группы с активными студентами нельзя удалять: это защищает связанный контур отчетов,
            дедлайнов и уведомлений.
          </div>
        </div>
      </Card>

      {loading ? <PageLoader label="Обновляем список групп..." /> : null}

      {filteredGroups.length ? (
        <>
          <div className="grid gap-4 md:hidden">
            {filteredGroups.map((group) => (
              <Card className="space-y-4" key={group.id}>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <CardTitle>{group.name}</CardTitle>
                    <CardDescription className="mt-2">
                      Создана {group.createdAt ? formatDate(group.createdAt) : "в текущем наборе"}
                    </CardDescription>
                  </div>
                  <span className="rounded-full bg-navy/5 px-3 py-1 text-xs font-semibold text-navy">
                    {group._count?.users ?? 0} студентов
                  </span>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Button data-testid={`group-edit-${group.id}`} onClick={() => openEditDialog(group)} variant="secondary">
                    <Pencil className="h-4 w-4" />
                    Изменить
                  </Button>
                  <Button data-testid={`group-delete-${group.id}`} onClick={() => void handleDelete(group)} variant="danger">
                    <Trash2 className="h-4 w-4" />
                    Удалить
                  </Button>
                </div>
              </Card>
            ))}
          </div>

          <Card className="hidden overflow-hidden md:block">
            <div className="overflow-x-auto">
              <Table>
                <THead>
                  <TR>
                    <TH>Группа</TH>
                    <TH>Студенты</TH>
                    <TH>Создана</TH>
                    <TH />
                  </TR>
                </THead>
                <TBody>
                  {filteredGroups.map((group) => (
                    <TR key={group.id}>
                      <TD className="font-medium text-navy">{group.name}</TD>
                      <TD>
                        <div className="inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                          <Users2 className="h-3.5 w-3.5" />
                          {group._count?.users ?? 0}
                        </div>
                      </TD>
                      <TD>{group.createdAt ? formatDate(group.createdAt) : "—"}</TD>
                      <TD>
                        <div className="flex items-center justify-end gap-2">
                          <Button data-testid={`group-edit-${group.id}`} onClick={() => openEditDialog(group)} size="sm" variant="secondary">
                            <Pencil className="h-4 w-4" />
                            Изменить
                          </Button>
                          <Button
                            data-testid={`group-delete-${group.id}`}
                            onClick={() => void handleDelete(group)}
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
          title="Группы не найдены"
          description="Попробуйте изменить поиск или создайте новую группу через кнопку в заголовке."
        />
      )}
    </div>
  );
}
