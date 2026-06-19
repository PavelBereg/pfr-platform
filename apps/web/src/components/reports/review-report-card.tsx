"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Clock3, RotateCcw, ShieldBan } from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { Report } from "@/types";

type ReviewStatus = "IN_REVIEW" | "NEEDS_REVISION" | "ACCEPTED" | "REJECTED";

type ReviewForm = {
  status: ReviewStatus;
  comment: string;
};

const statusOptions: Array<{
  value: ReviewStatus;
  label: string;
  description: string;
  icon: typeof Clock3;
  tone: string;
}> = [
  {
    value: "IN_REVIEW",
    label: "Оставить на проверке",
    description: "Используйте для промежуточного статуса, если проверка еще идет.",
    icon: Clock3,
    tone: "bg-muted text-muted-foreground"
  },
  {
    value: "NEEDS_REVISION",
    label: "Требует доработки",
    description: "Студент увидит замечания и сможет отправить новую версию.",
    icon: RotateCcw,
    tone: "bg-warning/10 text-warning"
  },
  {
    value: "ACCEPTED",
    label: "Принять отчет",
    description: "Работа завершена и фиксируется как успешно сданная.",
    icon: CheckCircle2,
    tone: "bg-emerald-100 text-emerald-700"
  },
  {
    value: "REJECTED",
    label: "Отклонить отчет",
    description: "Используйте только если работа не соответствует заданию критически.",
    icon: ShieldBan,
    tone: "bg-danger/10 text-danger"
  }
];

export function ReviewReportCard({
  report,
  onUpdated
}: {
  report: Report;
  onUpdated: (report: Report) => void;
}) {
  const [loading, setLoading] = useState(false);
  const { register, handleSubmit, setValue, watch } = useForm<ReviewForm>({
    defaultValues: {
      status: report.status === "SUBMITTED" ? "IN_REVIEW" : "NEEDS_REVISION",
      comment: ""
    }
  });
  const selectedStatus = watch("status");

  useEffect(() => {
    setValue("status", report.status === "SUBMITTED" ? "IN_REVIEW" : "NEEDS_REVISION");
  }, [report.status, setValue]);

  const submit = handleSubmit(async (values) => {
    setLoading(true);

    try {
      const updated = await api.patch<Report>(`/reports/${report.id}/review`, values);
      onUpdated(updated);
      toast.success("Решение сохранено");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Не удалось обновить отчет");
    } finally {
      setLoading(false);
    }
  });

  return (
    <Card>
      <CardTitle>Центр решения</CardTitle>
      <CardDescription>
        Выберите итог, добавьте контекст и сохраните решение без перехода в отдельную форму.
      </CardDescription>

      <div className="mt-5 grid gap-3">
        {statusOptions.map((option) => {
          const Icon = option.icon;
          const active = selectedStatus === option.value;

          return (
            <button
              className={cn(
                "rounded-[24px] border px-4 py-4 text-left transition",
                active ? "border-violet bg-violet/5 shadow-soft" : "border-border bg-card hover:border-violet/30"
              )}
              key={option.value}
              onClick={() => setValue("status", option.value)}
              type="button"
            >
              <div className="flex items-start gap-3">
                <div className={cn("rounded-2xl p-2", option.tone)}>
                  <Icon className="h-4 w-4" />
                </div>
                <div>
                  <p className="font-semibold text-navy">{option.label}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{option.description}</p>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      <form className="mt-6 space-y-4" onSubmit={submit}>
        <input type="hidden" {...register("status")} />

        <div className="space-y-2">
          <label className="text-sm font-medium text-muted-foreground">Комментарий преподавателя</label>
          <Textarea
            placeholder="Например: доработайте выводы, добавьте источники и уточните оформление."
            {...register("comment")}
          />
        </div>

        <Button className="w-full" disabled={loading} type="submit">
          {loading ? "Сохраняем..." : "Сохранить решение"}
        </Button>
      </form>
    </Card>
  );
}
