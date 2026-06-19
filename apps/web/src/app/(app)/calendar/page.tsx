"use client";

import { useEffect, useMemo, useState } from "react";
import { DayPicker } from "react-day-picker";
import { format } from "date-fns";
import { ru } from "date-fns/locale";

import { EmptyState } from "@/components/common/empty-state";
import { ErrorState } from "@/components/common/error-state";
import { PageHeader } from "@/components/common/page-header";
import { PageLoader } from "@/components/common/page-loader";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { api } from "@/lib/api";
import { getDeadlineBadgeClass, getDeadlineMeta } from "@/lib/deadline-utils";
import type { Paginated, Task } from "@/types";

export default function CalendarPage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(new Date());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError(null);

      try {
        const data = await api.get<Paginated<Task>>("/tasks?limit=50");
        setTasks(data.items);
      } catch (requestError) {
        setError(
          requestError instanceof Error
            ? requestError.message
            : "Не удалось загрузить календарь дедлайнов"
        );
      } finally {
        setLoading(false);
      }
    };

    void load();
  }, []);

  const tasksByDate = useMemo(() => {
    const map = new Map<string, Task[]>();

    tasks.forEach((task) => {
      const key = new Date(task.deadline).toDateString();
      const current = map.get(key) ?? [];
      current.push(task);
      map.set(key, current);
    });

    return map;
  }, [tasks]);

  const selectedTasks = selectedDate ? tasksByDate.get(selectedDate.toDateString()) ?? [] : [];
  const modifierMap = {
    upcoming: tasks
      .filter((task) => getDeadlineMeta(task.deadline).state === "UPCOMING")
      .map((task) => new Date(task.deadline)),
    dueSoon: tasks
      .filter((task) => getDeadlineMeta(task.deadline).state === "DUE_SOON")
      .map((task) => new Date(task.deadline)),
    overdue: tasks
      .filter((task) => getDeadlineMeta(task.deadline).state === "OVERDUE")
      .map((task) => new Date(task.deadline))
  };

  if (loading) {
    return <PageLoader label="Строим календарь дедлайнов..." />;
  }

  if (error) {
    return (
      <ErrorState
        title="Не удалось загрузить календарь"
        description={error}
      />
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Календарь дедлайнов"
        description="Полноэкранный календарь задач в стиле LMS с цветовой индикацией срочности."
      />

      <div className="grid gap-5 xl:grid-cols-[1.15fr_0.85fr]">
        <Card className="min-h-[720px]">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <CardTitle>Месячный обзор</CardTitle>
              <CardDescription>
                Зеленый — планово, желтый — скоро сдача, красный — просрочено.
              </CardDescription>
            </div>
          </div>

          <DayPicker
            locale={ru}
            mode="single"
            selected={selectedDate}
            onSelect={setSelectedDate}
            className="w-full"
            modifiers={modifierMap}
            modifiersClassNames={{
              upcoming: "bg-emerald-100 text-emerald-700 rounded-full",
              dueSoon: "bg-warning/15 text-warning rounded-full",
              overdue: "bg-danger/15 text-danger rounded-full"
            }}
          />
        </Card>

        <Card className="min-h-[720px]">
          <CardTitle>
            {selectedDate ? format(selectedDate, "d MMMM yyyy", { locale: ru }) : "Выберите день"}
          </CardTitle>
          <CardDescription>
            Список событий и дедлайнов на выбранную дату.
          </CardDescription>

          <div className="mt-6 space-y-4">
            {selectedTasks.length > 0 ? (
              selectedTasks.map((task) => {
                const deadlineMeta = getDeadlineMeta(task.deadline);

                return (
                  <div
                    className="rounded-[24px] border border-slate-100 bg-slate-50 px-4 py-4"
                    key={task.id}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-semibold text-navy">{task.title}</p>
                        <p className="mt-1 text-sm text-slate-500">
                          {task.subject.name} • {task.subject.teacher.fullName}
                        </p>
                      </div>
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${getDeadlineBadgeClass(deadlineMeta.tone)}`}
                      >
                        {deadlineMeta.label}
                      </span>
                    </div>
                    <p className="mt-3 text-sm leading-6 text-slate-600">{task.description}</p>
                  </div>
                );
              })
            ) : (
              <EmptyState
                title="На выбранный день событий нет"
                description="Переключите дату в календаре, чтобы увидеть ближайшие дедлайны."
              />
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
