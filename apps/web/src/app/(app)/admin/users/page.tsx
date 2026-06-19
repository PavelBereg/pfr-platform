"use client";

import { useCallback, useDeferredValue, useEffect, useMemo, useState } from "react";
import {
  ArchiveRestore,
  ArchiveX,
  Download,
  Pencil,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  UserPlus,
  UsersRound
} from "lucide-react";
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
import { ROLE_LABELS } from "@/lib/constants";
import { cn, formatDate } from "@/lib/utils";
import { useAuthStore } from "@/store/auth-store";
import type { Group, Paginated, Role, User } from "@/types";

type UserForm = {
  fullName: string;
  email: string;
  password?: string;
  telegramHandle?: string;
  role: Role;
  groupId?: string;
};

type ArchivedFilter = "active" | "archived" | "all";
type ImportMode = "create" | "upsert";

export default function AdminUsersPage() {
  const currentUser = useAuthStore((state) => state.user);
  const [usersData, setUsersData] = useState<Paginated<User> | null>(null);
  const [groups, setGroups] = useState<Group[]>([]);
  const [open, setOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [bulkSubmitting, setBulkSubmitting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<"" | Role>("");
  const [groupFilter, setGroupFilter] = useState("");
  const [archivedFilter, setArchivedFilter] = useState<ArchivedFilter>("active");
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkRole, setBulkRole] = useState<Role>("STUDENT");
  const [bulkGroupId, setBulkGroupId] = useState("");
  const [importCsv, setImportCsv] = useState("");
  const [importMode, setImportMode] = useState<ImportMode>("upsert");
  const deferredSearch = useDeferredValue(search);

  const { register, handleSubmit, reset, watch, formState } = useForm<UserForm>({
    mode: "onBlur",
    defaultValues: {
      role: "STUDENT",
      groupId: "",
      telegramHandle: ""
    }
  });
  const selectedRole = watch("role");

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);

    const query = new URLSearchParams({
      page: String(page),
      limit: "10",
      archived: archivedFilter
    });

    if (deferredSearch.trim()) {
      query.set("search", deferredSearch.trim());
    }

    if (roleFilter) {
      query.set("role", roleFilter);
    }

    if (groupFilter) {
      query.set("groupId", groupFilter);
    }

    try {
      const [usersResponse, groupsResponse] = await Promise.all([
        api.get<Paginated<User>>(`/users?${query.toString()}`),
        api.get<Group[]>("/groups")
      ]);
      setUsersData(usersResponse);
      setGroups(groupsResponse);
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Не удалось загрузить список пользователей"
      );
    } finally {
      setLoading(false);
    }
  }, [archivedFilter, deferredSearch, groupFilter, page, roleFilter]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  useEffect(() => {
    const pageIds = new Set((usersData?.items ?? []).map((item) => item.id));
    setSelectedIds((current) => current.filter((id) => pageIds.has(id)));
  }, [usersData]);

  const stats = useMemo(() => {
    const items = usersData?.items ?? [];

    return {
      total: usersData?.meta.total ?? 0,
      active: items.filter((user) => !user.isArchived).length,
      archived: items.filter((user) => user.isArchived).length,
      teachers: items.filter((user) => user.role === "TEACHER").length
    };
  }, [usersData]);

  const selectedUsers = useMemo(
    () => (usersData?.items ?? []).filter((user) => selectedIds.includes(user.id)),
    [selectedIds, usersData]
  );

  const hasArchivedSelection = selectedUsers.some((user) => user.isArchived);
  const hasActiveSelection = selectedUsers.some((user) => !user.isArchived);

  const exportQuery = useMemo(() => {
    const query = new URLSearchParams({
      archived: archivedFilter
    });

    if (deferredSearch.trim()) {
      query.set("search", deferredSearch.trim());
    }

    if (roleFilter) {
      query.set("role", roleFilter);
    }

    if (groupFilter) {
      query.set("groupId", groupFilter);
    }

    return query.toString();
  }, [archivedFilter, deferredSearch, groupFilter, roleFilter]);

  const openCreateDialog = () => {
    setEditingUser(null);
    reset({
      fullName: "",
      email: "",
      password: "",
      telegramHandle: "",
      role: "STUDENT",
      groupId: ""
    });
    setOpen(true);
  };

  const openEditDialog = (user: User) => {
    setEditingUser(user);
    reset({
      fullName: user.fullName,
      email: user.email,
      password: "",
      telegramHandle: user.telegramHandle ?? "",
      role: user.role,
      groupId: user.group?.id ?? ""
    });
    setOpen(true);
  };

  const onSubmit = handleSubmit(async (values) => {
    setSubmitting(true);

    try {
      const payload = {
        ...values,
        telegramHandle: values.telegramHandle?.trim() || null,
        groupId: values.role === "STUDENT" ? values.groupId || null : null,
        password: values.password?.trim() ? values.password : undefined
      };

      if (editingUser) {
        await api.patch<User>(`/admin/users/${editingUser.id}`, payload);
        toast.success("Пользователь обновлен");
      } else {
        await api.post<User>("/admin/users", payload);
        toast.success("Пользователь создан");
      }

      setOpen(false);
      setEditingUser(null);
      reset();
      void loadUsers();
    } catch (requestError) {
      toast.error(
        requestError instanceof Error ? requestError.message : "Не удалось сохранить пользователя"
      );
    } finally {
      setSubmitting(false);
    }
  });

  const handleDelete = async (user: User) => {
    const confirmed = window.confirm(`Удалить пользователя "${user.fullName}"?`);

    if (!confirmed) {
      return;
    }

    try {
      await api.delete(`/admin/users/${user.id}`);
      toast.success("Пользователь удален");
      void loadUsers();
    } catch (requestError) {
      toast.error(
        requestError instanceof Error ? requestError.message : "Не удалось удалить пользователя"
      );
    }
  };

  const handleBulkAction = async (
    action: "ARCHIVE" | "RESTORE" | "SET_ROLE" | "ASSIGN_GROUP" | "CLEAR_GROUP",
    idsOverride?: string[]
  ) => {
    const ids = idsOverride ?? selectedIds;

    if (!ids.length) {
      toast.error("Сначала выберите пользователей");
      return;
    }

    setBulkSubmitting(true);

    try {
      await api.post("/admin/users/bulk", {
        ids,
        action,
        role: action === "SET_ROLE" ? bulkRole : undefined,
        groupId: action === "ASSIGN_GROUP" || (action === "SET_ROLE" && bulkRole === "STUDENT") ? bulkGroupId || null : undefined
      });
      toast.success("Массовое действие выполнено");
      setSelectedIds(idsOverride ? selectedIds : []);
      void loadUsers();
    } catch (requestError) {
      toast.error(
        requestError instanceof Error
          ? requestError.message
          : "Не удалось выполнить массовое действие"
      );
    } finally {
      setBulkSubmitting(false);
    }
  };

  const handleExport = async () => {
    setExporting(true);

    try {
      const response = await api.get<{ filename: string; content: string; count: number }>(
        `/admin/users/export?${exportQuery}`
      );
      const blob = new Blob([response.content], {
        type: "text/csv;charset=utf-8"
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = response.filename;
      anchor.click();
      URL.revokeObjectURL(url);
      toast.success(`Экспортировано записей: ${response.count}`);
    } catch (requestError) {
      toast.error(
        requestError instanceof Error ? requestError.message : "Не удалось выгрузить таблицу"
      );
    } finally {
      setExporting(false);
    }
  };

  const handleImport = async () => {
    if (!importCsv.trim()) {
      toast.error("Добавьте CSV-данные или загрузите файл");
      return;
    }

    setImporting(true);

    try {
      const result = await api.post<{
        created: number;
        updated: number;
        skipped: number;
        errors: string[];
        totalRows: number;
      }>("/admin/users/import", {
        csv: importCsv,
        mode: importMode
      });

      toast.success(
        `Импорт завершен: создано ${result.created}, обновлено ${result.updated}, пропущено ${result.skipped}`
      );

      if (result.errors.length) {
        toast.warning(`Импорт с предупреждениями: ${result.errors[0]}`);
      }

      setImportOpen(false);
      setImportCsv("");
      void loadUsers();
    } catch (requestError) {
      toast.error(
        requestError instanceof Error ? requestError.message : "Не удалось импортировать CSV"
      );
    } finally {
      setImporting(false);
    }
  };

  const toggleSelection = (userId: string) => {
    setSelectedIds((current) =>
      current.includes(userId) ? current.filter((id) => id !== userId) : [...current, userId]
    );
  };

  const toggleSelectAllOnPage = () => {
    const pageIds = (usersData?.items ?? []).map((item) => item.id);

    if (!pageIds.length) {
      return;
    }

    setSelectedIds((current) =>
      current.length === pageIds.length ? [] : pageIds
    );
  };

  const resetFilters = () => {
    setSearch("");
    setRoleFilter("");
    setGroupFilter("");
    setArchivedFilter("active");
    setPage(1);
  };

  if (currentUser?.role !== "ADMIN") {
    return (
      <EmptyState
        title="Недостаточно прав"
        description="Раздел управления пользователями доступен только администраторам."
        primaryAction={{
          href: "/dashboard",
          label: "Вернуться на главную"
        }}
        secondaryAction={{
          href: "/settings",
          label: "Открыть настройки"
        }}
      />
    );
  }

  if (loading && !usersData) {
    return <PageLoader label="Загружаем CRM-панель пользователей..." />;
  }

  if (error && !usersData) {
    return (
      <ErrorState
        title="Не удалось загрузить пользователей"
        description={error}
        onRetry={() => void loadUsers()}
        hints={[
          "Проверьте доступность backend и корректность сессии администратора.",
          "Если ошибка появилась после массового действия, просто обновите таблицу и повторите запрос."
        ]}
        secondaryAction={{
          href: "/dashboard",
          label: "Назад к дашборду"
        }}
      />
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Пользователи"
        description="Управление ролями, архивом и импортом."
        action={
          <div className="flex flex-wrap gap-3">
            <Dialog onOpenChange={setImportOpen} open={importOpen}>
              <DialogTrigger asChild>
                <Button variant="secondary">
                  <Upload className="h-4 w-4" />
                  Импорт CSV
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Импорт списка пользователей</DialogTitle>
                  <DialogDescription>
                    Вставьте CSV или загрузите файл. Поддерживаются колонки `fullName`, `email`, `role`, `group`, `telegram`, `password`.
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4">
                  <div className="grid gap-4 md:grid-cols-2">
                    <select
                      className="flex h-11 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm"
                      onChange={(event) => setImportMode(event.target.value as ImportMode)}
                      value={importMode}
                    >
                      <option value="upsert">Обновлять и создавать</option>
                      <option value="create">Создавать только новые</option>
                    </select>
                    <Input
                      accept=".csv,text/csv"
                      data-testid="users-import-file-input"
                      type="file"
                      onChange={async (event) => {
                        const file = event.target.files?.[0];
                        if (!file) {
                          return;
                        }

                        setImportCsv(await file.text());
                      }}
                    />
                  </div>
                  <Textarea
                    data-testid="users-import-textarea"
                    placeholder={"fullName;email;role;group\nИванов Иван;ivanov@example.com;student;ИС-21"}
                    rows={10}
                    value={importCsv}
                    onChange={(event) => setImportCsv(event.target.value)}
                  />
                  <Button className="w-full" disabled={importing} onClick={handleImport}>
                    {importing ? "Импортируем..." : "Запустить импорт"}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>

            <Button disabled={exporting} onClick={handleExport} variant="secondary">
              <Download className="h-4 w-4" />
              {exporting ? "Готовим CSV..." : "Экспорт"}
            </Button>

            <Dialog
              onOpenChange={(nextOpen) => {
                setOpen(nextOpen);

                if (!nextOpen) {
                  setEditingUser(null);
                }
              }}
              open={open}
            >
              <DialogTrigger asChild>
                <Button onClick={openCreateDialog}>
                  <UserPlus className="h-4 w-4" />
                  Добавить пользователя
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>
                    {editingUser ? "Редактирование пользователя" : "Новый пользователь"}
                  </DialogTitle>
                  <DialogDescription>
                    Управляйте ролями, группами, паролями и контактами в одном окне.
                  </DialogDescription>
                </DialogHeader>
                <form className="space-y-4" onSubmit={onSubmit}>
                  <div className="space-y-2">
                    <Input
                      placeholder="ФИО"
                      {...register("fullName", {
                        required: "Введите ФИО",
                        minLength: {
                          value: 3,
                          message: "Слишком короткое имя"
                        }
                      })}
                    />
                    {formState.errors.fullName ? (
                      <p className="text-sm text-danger">{formState.errors.fullName.message}</p>
                    ) : null}
                  </div>
                  <div className="space-y-2">
                    <Input
                      placeholder="Email"
                      type="email"
                      {...register("email", {
                        required: "Введите email"
                      })}
                    />
                    {formState.errors.email ? (
                      <p className="text-sm text-danger">{formState.errors.email.message}</p>
                    ) : null}
                  </div>
                  <div className="space-y-2">
                    <Input
                      placeholder={editingUser ? "Новый пароль (необязательно)" : "Пароль"}
                      type="password"
                      {...register("password", {
                        validate: (value) => {
                          if (!value) {
                            return true;
                          }

                          return value.length >= 8 || "Пароль должен содержать минимум 8 символов";
                        }
                      })}
                    />
                    {formState.errors.password ? (
                      <p className="text-sm text-danger">{formState.errors.password.message}</p>
                    ) : null}
                  </div>
                  <Input
                    placeholder="@telegram_handle"
                    {...register("telegramHandle")}
                  />
                  <select
                    className="flex h-11 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm"
                    {...register("role", { required: true })}
                  >
                    <option value="STUDENT">Студент</option>
                    <option value="TEACHER">Преподаватель</option>
                    <option value="ADMIN">Администратор</option>
                  </select>
                  {selectedRole === "STUDENT" ? (
                    <select
                      className="flex h-11 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm"
                      {...register("groupId")}
                    >
                      <option value="">Без группы</option>
                      {groups.map((group) => (
                        <option key={group.id} value={group.id}>
                          {group.name}
                        </option>
                      ))}
                    </select>
                  ) : null}
                  <Button className="w-full" disabled={submitting} type="submit">
                    {submitting ? "Сохраняем..." : editingUser ? "Сохранить изменения" : "Создать пользователя"}
                  </Button>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        }
      />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatsCard accent="#123A72" label="Всего найдено" value={stats.total} />
        <StatsCard accent="#3F7E6B" label="Активных на странице" value={stats.active} />
        <StatsCard accent="#D1A72A" label="Архивных на странице" value={stats.archived} />
        <StatsCard accent="#2158A8" label="Преподавателей на странице" value={stats.teachers} />
      </div>

      <Card className="space-y-4">
        <div className="grid gap-3 xl:grid-cols-[1.3fr_0.8fr_0.8fr_0.8fr]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              className="pl-11"
              data-testid="users-search-input"
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Поиск по имени, email или группе..."
              value={search}
            />
          </div>
          <select
            className="flex h-11 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm"
            data-testid="users-role-filter"
            onChange={(event) => {
              setRoleFilter(event.target.value as "" | Role);
              setPage(1);
            }}
            value={roleFilter}
          >
            <option value="">Все роли</option>
            <option value="STUDENT">Студенты</option>
            <option value="TEACHER">Преподаватели</option>
            <option value="ADMIN">Администраторы</option>
          </select>
          <select
            className="flex h-11 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm"
            data-testid="users-group-filter"
            onChange={(event) => {
              setGroupFilter(event.target.value);
              setPage(1);
            }}
            value={groupFilter}
          >
            <option value="">Все группы</option>
            {groups.map((group) => (
              <option key={group.id} value={group.id}>
                {group.name}
              </option>
            ))}
          </select>
          <select
            className="flex h-11 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm"
            data-testid="users-archived-filter"
            onChange={(event) => {
              setArchivedFilter(event.target.value as ArchivedFilter);
              setPage(1);
            }}
            value={archivedFilter}
          >
            <option value="active">Только активные</option>
            <option value="archived">Только архив</option>
            <option value="all">Все статусы</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-sm text-slate-500">
          <div className="rounded-[18px] border border-violet/10 bg-violet/5 px-4 py-3">
            Архив скрывает учетную запись из рабочих списков, но сохраняет историю отчетов, комментариев и аналитики.
          </div>
          <Button onClick={resetFilters} size="sm" variant="ghost">
            Сбросить фильтры
          </Button>
        </div>
      </Card>

      {selectedIds.length ? (
        <Card className="space-y-4 border-violet/20 bg-violet/5">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
            <div>
              <p className="text-sm font-semibold text-navy">Выбрано пользователей: {selectedIds.length}</p>
              <p className="mt-1 text-sm text-slate-500">
                Массово меняйте роли, группы и статус архива без открытия каждой карточки.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {hasActiveSelection ? (
                <Button
                  disabled={bulkSubmitting}
                  onClick={() => void handleBulkAction("ARCHIVE")}
                  size="sm"
                  variant="secondary"
                >
                  <ArchiveX className="h-4 w-4" />
                  В архив
                </Button>
              ) : null}
              {hasArchivedSelection ? (
                <Button
                  disabled={bulkSubmitting}
                  onClick={() => void handleBulkAction("RESTORE")}
                  size="sm"
                  variant="secondary"
                >
                  <ArchiveRestore className="h-4 w-4" />
                  Вернуть
                </Button>
              ) : null}
            </div>
          </div>

          <div className="grid gap-3 xl:grid-cols-[0.95fr_0.95fr_0.8fr_0.8fr]">
            <select
              className="flex h-11 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm"
              onChange={(event) => setBulkRole(event.target.value as Role)}
              value={bulkRole}
            >
              <option value="STUDENT">Сделать студентами</option>
              <option value="TEACHER">Сделать преподавателями</option>
              <option value="ADMIN">Сделать администраторами</option>
            </select>
            <select
              className="flex h-11 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm"
              onChange={(event) => setBulkGroupId(event.target.value)}
              value={bulkGroupId}
            >
              <option value="">Группа для bulk-операции</option>
              {groups.map((group) => (
                <option key={group.id} value={group.id}>
                  {group.name}
                </option>
              ))}
            </select>
            <Button
              disabled={bulkSubmitting}
              onClick={() => void handleBulkAction("SET_ROLE")}
              variant="secondary"
            >
              <ShieldCheck className="h-4 w-4" />
              Сменить роль
            </Button>
            <div className="flex flex-wrap gap-2">
              <Button
                className="flex-1"
                disabled={bulkSubmitting}
                onClick={() => void handleBulkAction("ASSIGN_GROUP")}
                variant="secondary"
              >
                <UsersRound className="h-4 w-4" />
                Назначить группу
              </Button>
              <Button
                className="flex-1"
                disabled={bulkSubmitting}
                onClick={() => void handleBulkAction("CLEAR_GROUP")}
                variant="ghost"
              >
                Снять группу
              </Button>
            </div>
          </div>
        </Card>
      ) : null}

      {loading ? <PageLoader label="Обновляем CRM-таблицу..." /> : null}

      {usersData?.items.length ? (
        <>
          <div className="grid gap-4 md:hidden">
            {usersData.items.map((item) => (
              <Card className="space-y-4" key={item.id}>
                <div className="flex items-start gap-4">
                  <input
                    data-testid={`user-select-${item.id}`}
                    checked={selectedIds.includes(item.id)}
                    className="mt-1 h-5 w-5 rounded border-slate-300 text-violet focus:ring-violet/30"
                    onChange={() => toggleSelection(item.id)}
                    type="checkbox"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-navy">{item.fullName}</p>
                        <p className="mt-1 truncate text-sm text-slate-500">{item.email}</p>
                      </div>
                      <div className="flex flex-col items-end gap-2">
                        <span className="rounded-full bg-violet/10 px-3 py-1 text-xs font-semibold text-violet">
                          {ROLE_LABELS[item.role]}
                        </span>
                        <span
                          className={cn(
                            "rounded-full px-3 py-1 text-xs font-semibold",
                            item.isArchived ? "bg-amber-100 text-amber-700" : "bg-emerald-100 text-emerald-700"
                          )}
                        >
                          {item.isArchived ? "Архив" : "Активен"}
                        </span>
                      </div>
                    </div>
                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      <div className="rounded-[20px] border border-slate-100 bg-slate-50 px-4 py-3">
                        <p className="text-xs uppercase tracking-[0.18em] text-slate-400">Группа</p>
                        <p className="mt-2 font-medium text-navy">{item.group?.name ?? "—"}</p>
                      </div>
                      <div className="rounded-[20px] border border-slate-100 bg-slate-50 px-4 py-3">
                        <p className="text-xs uppercase tracking-[0.18em] text-slate-400">Создан</p>
                        <p className="mt-2 font-medium text-navy">
                          {item.createdAt ? formatDate(item.createdAt) : "—"}
                        </p>
                      </div>
                    </div>
                    {item.telegramHandle ? (
                      <p className="mt-3 text-sm text-slate-500">Telegram: {item.telegramHandle}</p>
                    ) : null}
                    <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                      <Button onClick={() => openEditDialog(item)} variant="secondary">
                        <Pencil className="h-4 w-4" />
                        Изменить
                      </Button>
                      <Button
                        onClick={() => void handleBulkAction(item.isArchived ? "RESTORE" : "ARCHIVE", [item.id])}
                        variant="ghost"
                      >
                        {item.isArchived ? (
                          <>
                            <ArchiveRestore className="h-4 w-4" />
                            Вернуть
                          </>
                        ) : (
                          <>
                            <ArchiveX className="h-4 w-4" />
                            В архив
                          </>
                        )}
                      </Button>
                      <Button
                        disabled={item.id === currentUser.id}
                        onClick={() => void handleDelete(item)}
                        variant="danger"
                      >
                        <Trash2 className="h-4 w-4" />
                        Удалить
                      </Button>
                    </div>
                  </div>
                </div>
              </Card>
            ))}
          </div>

          <Card className="hidden overflow-hidden md:block">
            <div className="overflow-x-auto">
              <Table>
                <THead>
                  <TR>
                    <TH className="w-12">
                      <input
                        checked={(usersData.items ?? []).length > 0 && selectedIds.length === usersData.items.length}
                        className="h-4 w-4 rounded border-slate-300 text-violet focus:ring-violet/30"
                        onChange={toggleSelectAllOnPage}
                        type="checkbox"
                      />
                    </TH>
                    <TH>ФИО</TH>
                    <TH>Email</TH>
                    <TH>Роль</TH>
                    <TH>Группа</TH>
                    <TH>Статус</TH>
                    <TH>Создан</TH>
                    <TH />
                  </TR>
                </THead>
                <TBody>
                  {usersData.items.map((item) => (
                    <TR data-testid={`user-row-${item.id}`} key={item.id}>
                      <TD>
                        <input
                          data-testid={`user-select-${item.id}`}
                          checked={selectedIds.includes(item.id)}
                          className="h-4 w-4 rounded border-slate-300 text-violet focus:ring-violet/30"
                          onChange={() => toggleSelection(item.id)}
                          type="checkbox"
                        />
                      </TD>
                      <TD className="font-medium text-navy">
                        <div>
                          <p>{item.fullName}</p>
                          {item.telegramHandle ? (
                            <p className="mt-1 text-xs text-slate-400">{item.telegramHandle}</p>
                          ) : null}
                        </div>
                      </TD>
                      <TD>{item.email}</TD>
                      <TD>{ROLE_LABELS[item.role]}</TD>
                      <TD>{item.group?.name ?? "—"}</TD>
                      <TD>
                        <span
                          className={cn(
                            "rounded-full px-3 py-1 text-xs font-semibold",
                            item.isArchived ? "bg-amber-100 text-amber-700" : "bg-emerald-100 text-emerald-700"
                          )}
                        >
                          {item.isArchived ? "Архив" : "Активен"}
                        </span>
                      </TD>
                      <TD>{item.createdAt ? formatDate(item.createdAt) : "—"}</TD>
                      <TD>
                        <div className="flex items-center gap-2">
                          <Button
                            onClick={() => openEditDialog(item)}
                            size="sm"
                            variant="secondary"
                          >
                            <Pencil className="h-4 w-4" />
                            Изменить
                          </Button>
                          <Button
                            onClick={() => void handleBulkAction(item.isArchived ? "RESTORE" : "ARCHIVE", [item.id])}
                            size="sm"
                            variant="ghost"
                          >
                            {item.isArchived ? "Вернуть" : "В архив"}
                          </Button>
                          <Button
                            disabled={item.id === currentUser.id}
                            onClick={() => void handleDelete(item)}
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

          <PaginationControls
            itemLabel="пользователей"
            onPageChange={setPage}
            page={usersData.meta.page}
            total={usersData.meta.total}
            totalPages={usersData.meta.totalPages}
          />
        </>
      ) : (
        <EmptyState
          title="Пользователи не найдены"
          description="Измените фильтры поиска, откройте архив или импортируйте CSV-список, чтобы быстро заполнить систему."
          hints={[
            "Если у вас уже есть ведомость, вставьте CSV прямо в импорт-диалог.",
            "Архивные записи можно показать через фильтр статуса без потери истории."
          ]}
          primaryAction={{
            label: "Добавить пользователя",
            onClick: openCreateDialog
          }}
          secondaryAction={{
            label: "Сбросить фильтры",
            onClick: resetFilters
          }}
        />
      )}
    </div>
  );
}
