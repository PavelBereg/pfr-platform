"use client";

import { format } from "date-fns";
import { ru } from "date-fns/locale";
import { DayPicker } from "react-day-picker";
import "react-day-picker/style.css";

import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import type { Task } from "@/types";

export function DeadlineCalendar({ deadlines }: { deadlines: Task[] }) {
  const modifiers = {
    booked: deadlines.map((deadline) => new Date(deadline.deadline))
  };

  return (
    <Card>
      <div className="mb-4 flex items-center justify-between">
        <div>
          <CardTitle>Календарь дедлайнов</CardTitle>
          <CardDescription>Отмечены ближайшие сдачи и контрольные даты.</CardDescription>
        </div>
      </div>

      <DayPicker
        locale={ru}
        mode="single"
        className="w-full"
        modifiers={modifiers}
        modifiersClassNames={{
          booked: "bg-violet text-white rounded-full"
        }}
      />

      <div className="mt-4 space-y-3">
        {deadlines.slice(0, 3).map((task) => (
          <div
            key={task.id}
            className="rounded-2xl border border-slate-100 bg-slate-50 px-4 py-3"
          >
            <p className="font-medium text-navy">{task.title}</p>
            <p className="text-sm text-slate-500">
              {task.subject.name} • {format(new Date(task.deadline), "d MMMM yyyy", { locale: ru })}
            </p>
          </div>
        ))}
      </div>
    </Card>
  );
}
