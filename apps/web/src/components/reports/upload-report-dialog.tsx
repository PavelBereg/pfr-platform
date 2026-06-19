"use client";

import { useEffect, useMemo, useState } from "react";
import { useDropzone } from "react-dropzone";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { AlertTriangle, CalendarClock, CloudUpload, FileBadge2, Info, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import { formatFileSize, getDeadlineMeta, validateReportFile } from "@/lib/report-utils";
import { formatDate } from "@/lib/utils";
import type { Report, Task } from "@/types";

type FormValues = {
  title: string;
  taskId: string;
  comment: string;
};

export function UploadReportDialog({
  tasks,
  onSubmitted,
  initialTaskId,
  initialTitle,
  defaultOpen = false,
  onDialogOpenChange
}: {
  tasks: Task[];
  onSubmitted: (report: Report) => void;
  initialTaskId?: string;
  initialTitle?: string;
  defaultOpen?: boolean;
  onDialogOpenChange?: (open: boolean) => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const { register, handleSubmit, reset, watch, formState } = useForm<FormValues>({
    mode: "onBlur",
    defaultValues: {
      title: initialTitle ?? "",
      taskId: initialTaskId ?? "",
      comment: ""
    }
  });

  const selectedTaskId = watch("taskId");
  const selectedTask = tasks.find((task) => task.id === selectedTaskId);
  const deadlineMeta = selectedTask ? getDeadlineMeta(selectedTask.deadline) : null;

  const accept = useMemo(
    () => ({
      "application/pdf": [".pdf"],
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"],
      "application/zip": [".zip"],
      "application/x-zip-compressed": [".zip"]
    }),
    []
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept,
    maxSize: 20 * 1024 * 1024,
    multiple: false,
    onDrop: (acceptedFiles) => {
      const nextFile = acceptedFiles[0] ?? null;

      if (!nextFile) {
        return;
      }

      const validationMessage = validateReportFile(nextFile);

      if (validationMessage) {
        toast.error(validationMessage);
        setFile(null);
        return;
      }

      setFile(nextFile);
    },
    onDropRejected: (rejections) => {
      const firstError = rejections[0]?.errors[0];

      if (!firstError) {
        toast.error("Не удалось добавить файл");
        return;
      }

      if (firstError.code === "file-too-large") {
        toast.error("Файл слишком большой. Максимальный размер — 20 МБ");
        return;
      }

      toast.error("Допустимы только PDF, DOCX или ZIP");
    }
  });
  const uploadInputProps = getInputProps();

  useEffect(() => {
    reset({
      title: initialTitle ?? "",
      taskId: initialTaskId ?? "",
      comment: ""
    });
  }, [initialTaskId, initialTitle, reset]);

  useEffect(() => {
    if (defaultOpen) {
      setOpen(true);
    }
  }, [defaultOpen]);

  const onSubmit = handleSubmit(async (values) => {
    if (!file) {
      toast.error("Выберите файл отчета");
      return;
    }

    if (selectedTask && getDeadlineMeta(selectedTask.deadline).isOverdue) {
      toast.error("Срок сдачи по выбранному заданию уже истек");
      return;
    }

    setLoading(true);

    try {
      const formData = new FormData();
      formData.append("title", values.title);
      formData.append("taskId", values.taskId);
      formData.append("comment", values.comment ?? "");
      formData.append("file", file);

      const report = await api.post<Report>("/reports", formData);
      onSubmitted(report);
      toast.success("Отчет отправлен на проверку");
      setOpen(false);
      onDialogOpenChange?.(false);
      setFile(null);
      reset();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Не удалось отправить отчет");
    } finally {
      setLoading(false);
    }
  });

  return (
    <Dialog
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        onDialogOpenChange?.(nextOpen);

        if (!nextOpen) {
          setFile(null);
          reset({
            title: initialTitle ?? "",
            taskId: initialTaskId ?? "",
            comment: ""
          });
        }
      }}
      open={open}
    >
      <DialogTrigger asChild>
        <Button data-testid="upload-report-open-button">Загрузить отчет</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Отправка отчета</DialogTitle>
          <DialogDescription>
            Поддерживаются PDF, DOCX и ZIP до 20 МБ. После отправки отчет сразу попадет в очередь проверки.
          </DialogDescription>
        </DialogHeader>

        <form className="space-y-4" onSubmit={onSubmit}>
          <div
            {...getRootProps()}
            className={`rounded-[28px] border border-dashed p-8 text-center transition ${
              isDragActive ? "border-violet bg-violet/5" : "border-slate-200 bg-slate-50"
            }`}
          >
            <input data-testid="upload-report-file-input" {...uploadInputProps} />
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-violet shadow-soft">
              <CloudUpload className="h-7 w-7" />
            </div>
            <p className="font-medium text-navy">Перетащите файл сюда</p>
            <p className="mt-1 text-sm text-slate-500">или нажмите для выбора</p>
            {file ? (
              <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm shadow-sm">
                <FileBadge2 className="h-4 w-4 text-violet" />
                <span>{file.name}</span>
                <span className="text-slate-400">• {formatFileSize(file.size)}</span>
                <button
                  className="text-slate-400 transition hover:text-danger"
                  onClick={(event) => {
                    event.stopPropagation();
                    setFile(null);
                  }}
                  type="button"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <p className="mt-4 text-xs text-slate-400">PDF, DOCX, ZIP • максимум 20 МБ</p>
            )}
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-600">Название отчета</label>
              <Input
                data-testid="upload-report-title-input"
                placeholder="Отчет по практике"
                {...register("title", {
                  required: "Введите название отчета",
                  minLength: {
                    value: 3,
                    message: "Название слишком короткое"
                  }
                })}
              />
              {formState.errors.title ? (
                <p className="text-sm text-danger">{formState.errors.title.message}</p>
              ) : null}
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-slate-600">Задание</label>
              <select
                data-testid="upload-report-task-select"
                className="flex h-11 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm text-slate-900 outline-none focus:border-violet/50 focus:ring-4 focus:ring-violet/10"
                {...register("taskId", { required: "Выберите задание" })}
              >
                <option value="">Выберите задание</option>
                {tasks.map((task) => (
                  <option key={task.id} value={task.id}>
                    {task.title} • {task.subject.name}
                  </option>
                ))}
              </select>
              {formState.errors.taskId ? (
                <p className="text-sm text-danger">{formState.errors.taskId.message}</p>
              ) : null}
            </div>
          </div>

          {selectedTask ? (
            <div
              className={`rounded-[24px] border px-4 py-4 text-sm ${
                deadlineMeta?.tone === "danger"
                  ? "border-danger/20 bg-danger/5"
                  : deadlineMeta?.tone === "warning"
                    ? "border-warning/20 bg-warning/5"
                    : "border-emerald-200 bg-emerald-50/70"
              }`}
            >
              <div className="flex items-start gap-3">
                {deadlineMeta?.tone === "danger" ? (
                  <AlertTriangle className="mt-0.5 h-5 w-5 text-danger" />
                ) : deadlineMeta?.tone === "warning" ? (
                  <CalendarClock className="mt-0.5 h-5 w-5 text-warning" />
                ) : (
                  <Info className="mt-0.5 h-5 w-5 text-emerald-600" />
                )}
                <div className="space-y-1">
                  <p className="font-medium text-navy">
                    {selectedTask.subject.name} • дедлайн {formatDate(selectedTask.deadline)}
                  </p>
                  <p
                    className={
                      deadlineMeta?.tone === "danger"
                        ? "text-danger"
                        : deadlineMeta?.tone === "warning"
                          ? "text-warning"
                          : "text-emerald-700"
                    }
                  >
                    {deadlineMeta?.label}. {deadlineMeta?.description}
                  </p>
                </div>
              </div>
            </div>
          ) : null}

          <div className="space-y-2">
            <label className="text-sm font-medium text-slate-600">Комментарий</label>
            <Textarea
              data-testid="upload-report-comment-input"
              placeholder="Кратко опишите, что обновили или на что обратить внимание."
              {...register("comment")}
            />
          </div>

          <Button
            className="w-full"
            data-testid="upload-report-submit-button"
            disabled={loading || !file || Boolean(deadlineMeta?.isOverdue)}
            type="submit"
          >
            {loading ? "Отправляем..." : "Отправить на проверку"}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
