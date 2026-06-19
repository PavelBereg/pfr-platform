"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BrainCircuit,
  Download,
  FileText,
  FileUp,
  Layers3,
  MessageSquareText,
  ShieldCheck
} from "lucide-react";
import { toast } from "sonner";

import { EmptyState } from "@/components/common/empty-state";
import { ErrorState } from "@/components/common/error-state";
import { PageHeader } from "@/components/common/page-header";
import { PageLoader } from "@/components/common/page-loader";
import { ReportStatusBadge } from "@/components/reports/report-status-badge";
import { ReviewReportCard } from "@/components/reports/review-report-card";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { api, getAssetUrl } from "@/lib/api";
import { getDeadlineBadgeClass, getDeadlineMeta } from "@/lib/deadline-utils";
import { REPORT_STATUS_LABELS, ROLE_LABELS } from "@/lib/constants";
import { buildReportActivity } from "@/lib/report-activity";
import { canPreviewReport, validateReportFile } from "@/lib/report-utils";
import { cn, formatDate } from "@/lib/utils";
import { useAuthStore } from "@/store/auth-store";
import { useRealtimeStore } from "@/store/realtime-store";
import type { Comment, Report, ReportVersion } from "@/types";

export default function ReportDetailsPage({ params }: { params: { id: string } }) {
  const user = useAuthStore((state) => state.user);
  const reportsRevision = useRealtimeStore((state) => state.reportsRevision);
  const [report, setReport] = useState<Report | null>(null);
  const [commentText, setCommentText] = useState("");
  const [resubmitComment, setResubmitComment] = useState("");
  const [resubmitFile, setResubmitFile] = useState<File | null>(null);
  const [selectedVersion, setSelectedVersion] = useState<ReportVersion | null>(null);
  const [loading, setLoading] = useState(true);
  const [submittingComment, setSubmittingComment] = useState(false);
  const [resubmitting, setResubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewAvailable, setPreviewAvailable] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(true);
  const [recalculatingInsight, setRecalculatingInsight] = useState(false);

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      setReport(await api.get<Report>(`/reports/${params.id}`));
    } catch (requestError) {
      setReport(null);
      setError(
        requestError instanceof Error ? requestError.message : "Не удалось загрузить карточку отчета"
      );
    } finally {
      setLoading(false);
    }
  }, [params.id]);

  useEffect(() => {
    void loadReport();
  }, [loadReport, reportsRevision]);

  useEffect(() => {
    if (report?.versions.length) {
      setSelectedVersion(report.versions[0] ?? null);
      return;
    }

    setSelectedVersion(null);
  }, [report]);

  useEffect(() => {
    if (!selectedVersion) {
      setPreviewAvailable(false);
      setPreviewLoading(false);
      return;
    }

    if (!canPreviewReport(selectedVersion.fileUrl)) {
      setPreviewAvailable(false);
      setPreviewLoading(false);
      return;
    }

    let cancelled = false;

    const checkPreview = async () => {
      setPreviewLoading(true);

      try {
        const response = await fetch(getAssetUrl(selectedVersion.fileUrl), {
          method: "HEAD",
          cache: "no-store"
        });

        if (!cancelled) {
          setPreviewAvailable(response.ok);
        }
      } catch {
        if (!cancelled) {
          setPreviewAvailable(false);
        }
      } finally {
        if (!cancelled) {
          setPreviewLoading(false);
        }
      }
    };

    void checkPreview();

    return () => {
      cancelled = true;
    };
  }, [selectedVersion]);

  const handleCommentSubmit = async () => {
    if (!commentText.trim() || !report) {
      return;
    }

    setSubmittingComment(true);

    try {
      const newComment = await api.post<Comment>("/comments", {
        reportId: report.id,
        text: commentText
      });
      setReport({
        ...report,
        comments: [...report.comments, newComment]
      });
      setCommentText("");
      toast.success("Комментарий добавлен");
    } catch (requestError) {
      toast.error(
        requestError instanceof Error ? requestError.message : "Не удалось отправить комментарий"
      );
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleResubmit = async () => {
    if (!report || !resubmitFile) {
      toast.error("Приложите новую версию файла");
      return;
    }

    setResubmitting(true);

    try {
      const formData = new FormData();
      formData.append("file", resubmitFile);
      formData.append("comment", resubmitComment);
      const updated = await api.post<Report>(`/reports/${report.id}/resubmit`, formData);
      setReport(updated);
      setResubmitComment("");
      setResubmitFile(null);
      toast.success("Новая версия отправлена");
    } catch (requestError) {
      toast.error(
        requestError instanceof Error ? requestError.message : "Не удалось отправить новую версию"
      );
    } finally {
      setResubmitting(false);
    }
  };

  const handleRecalculateInsight = async () => {
    if (!report) {
      return;
    }

    setRecalculatingInsight(true);

    try {
      const updated = await api.post<Report>(`/reports/${report.id}/insight/recalculate`);
      setReport(updated);
      toast.success("AI-анализ пересчитан");
    } catch (requestError) {
      toast.error(
        requestError instanceof Error ? requestError.message : "Не удалось обновить AI-анализ"
      );
    } finally {
      setRecalculatingInsight(false);
    }
  };

  const activity = useMemo(() => (report ? buildReportActivity(report) : []), [report]);

  if (loading) {
    return <PageLoader label="Открываем карточку отчета..." />;
  }

  if (error) {
    return (
      <ErrorState
        title="Не удалось открыть отчет"
        description={error}
        onRetry={() => void loadReport()}
        hints={[
          "Проверьте, что у вас есть доступ к этому отчету и он не был удален.",
          "Если ошибка пришла после проверки преподавателя, просто обновите карточку еще раз."
        ]}
        secondaryAction={{
          href: "/reports",
          label: "Назад к списку"
        }}
      />
    );
  }

  if (!report) {
    return (
      <EmptyState
        title="Отчет не найден"
        description="Возможно, ссылка устарела или у вас нет прав на просмотр этой карточки."
        primaryAction={{
          href: "/reports",
          label: "Вернуться к отчетам"
        }}
        secondaryAction={{
          href: "/dashboard",
          label: "Открыть главную"
        }}
      />
    );
  }

  const canResubmit =
    user?.role === "STUDENT" &&
    (report.status === "NEEDS_REVISION" || report.status === "REJECTED");
  const deadlineMeta = getDeadlineMeta(report.task.deadline);
  const structureTone =
    (report.insight?.structureScore ?? 0) >= 80
      ? "bg-emerald-100 text-emerald-700"
      : (report.insight?.structureScore ?? 0) >= 68
        ? "bg-amber-100 text-amber-700"
        : "bg-rose-100 text-rose-700";
  const plagiarismTone =
    (report.insight?.plagiarismScore ?? 100) <= 18
      ? "bg-emerald-100 text-emerald-700"
      : (report.insight?.plagiarismScore ?? 100) <= 28
        ? "bg-amber-100 text-amber-700"
        : "bg-rose-100 text-rose-700";

  return (
    <div className="space-y-5">
      <PageHeader
        title={report.title}
        description={`${report.task.subject.name} • преподаватель ${report.task.subject.teacher.fullName}`}
      />

      <div className="grid gap-5 xl:grid-cols-[0.9fr_1.35fr_0.95fr]">
        <div className="space-y-5">
          <Card>
            <CardTitle>Сводка по отчету</CardTitle>
            <div className="mt-5 space-y-4 text-sm text-muted-foreground">
              <div>
                <p className="text-muted-foreground">Статус</p>
                <div className="mt-2">
                  <ReportStatusBadge status={report.status} testId="report-status-badge" />
                </div>
              </div>
              <div>
                <p className="text-muted-foreground">Автор</p>
                <p className="mt-1 font-medium text-navy">{report.student.fullName}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Группа</p>
                <p className="mt-1 font-medium text-navy">{report.student.group?.name ?? "Не указана"}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Последняя отправка</p>
                <p className="mt-1 font-medium text-navy">{formatDate(report.updatedAt)}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Дедлайн задания</p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <span className="font-medium text-navy">{formatDate(report.task.deadline)}</span>
                  <span className={cn("rounded-full px-3 py-1 text-xs font-semibold", getDeadlineBadgeClass(deadlineMeta.tone))}>
                    {deadlineMeta.label}
                  </span>
                </div>
              </div>
              <div>
                <p className="text-muted-foreground">Текущая версия</p>
                <p className="mt-1 font-medium text-navy">
                  {selectedVersion?.note ?? "Последняя версия"} • {selectedVersion ? formatDate(selectedVersion.submittedAt) : "—"}
                </p>
              </div>
              <a
                className="inline-flex items-center gap-2 rounded-2xl bg-muted px-4 py-3 font-medium text-navy"
                href={getAssetUrl(selectedVersion?.fileUrl ?? report.fileUrl)}
                target="_blank"
              >
                <Download className="h-4 w-4" />
                Скачать выбранную версию
              </a>
            </div>
          </Card>

          {canResubmit ? (
            <Card>
              <CardTitle>Повторная отправка</CardTitle>
              <CardDescription>
                Отправьте новую версию с кратким описанием исправлений по замечаниям.
              </CardDescription>
              <div className="mt-5 space-y-4">
                {deadlineMeta.isOverdue ? (
                  <div className="rounded-[22px] border border-danger/20 bg-danger/5 px-4 py-4 text-sm text-danger">
                    Срок сдачи уже истек. Без изменения дедлайна система не примет новую версию.
                  </div>
                ) : null}
                <input
                  accept=".pdf,.docx,.zip"
                  className="block w-full rounded-2xl border border-border bg-card p-3 text-sm text-foreground"
                  data-testid="resubmit-file-input"
                  type="file"
                  onChange={(event) => {
                    const nextFile = event.target.files?.[0] ?? null;

                    if (!nextFile) {
                      setResubmitFile(null);
                      return;
                    }

                    const validationMessage = validateReportFile(nextFile);

                    if (validationMessage) {
                      toast.error(validationMessage);
                      event.target.value = "";
                      setResubmitFile(null);
                      return;
                    }

                    setResubmitFile(nextFile);
                  }}
                />
                <Textarea
                  placeholder="Что изменено в новой версии?"
                  value={resubmitComment}
                  onChange={(event) => setResubmitComment(event.target.value)}
                />
                <Button
                  className="w-full"
                  data-testid="resubmit-submit-button"
                  disabled={!resubmitFile || resubmitting || deadlineMeta.isOverdue}
                  onClick={handleResubmit}
                >
                  <FileUp className="h-4 w-4" />
                  {resubmitting ? "Отправляем..." : "Отправить новую версию"}
                </Button>
              </div>
            </Card>
          ) : null}

          <Card>
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <BrainCircuit className="h-4 w-4 text-violet" />
                <CardTitle>AI-анализ и антиплагиат</CardTitle>
              </div>
              <Button
                disabled={recalculatingInsight}
                onClick={handleRecalculateInsight}
                size="sm"
                variant="secondary"
              >
                {recalculatingInsight ? "Пересчитываем..." : "Пересчитать"}
              </Button>
            </div>

            {report.insight ? (
              <div className="mt-5 space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-[22px] border border-border bg-muted/60 p-4">
                    <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Structure score</p>
                    <div className="mt-3 flex items-center gap-3">
                      <p className="text-3xl font-semibold text-navy">{report.insight.structureScore}</p>
                      <span className={cn("rounded-full px-3 py-1 text-xs font-semibold", structureTone)}>
                        {report.insight.structureScore >= 80
                          ? "Сильная структура"
                          : report.insight.structureScore >= 68
                            ? "Нужно усилить"
                            : "Есть риски"}
                      </span>
                    </div>
                  </div>

                  <div className="rounded-[22px] border border-border bg-muted/60 p-4">
                    <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Similarity risk</p>
                    <div className="mt-3 flex items-center gap-3">
                      <p className="text-3xl font-semibold text-navy">{report.insight.plagiarismScore}%</p>
                      <span className={cn("rounded-full px-3 py-1 text-xs font-semibold", plagiarismTone)}>
                        {report.insight.plagiarismScore <= 18
                          ? "Зеленая зона"
                          : report.insight.plagiarismScore <= 28
                            ? "Нужна проверка"
                            : "Высокий риск"}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-[22px] border border-border bg-card/70 p-4">
                    <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Слов</p>
                    <p className="mt-3 text-2xl font-semibold text-navy">{report.insight.wordCount}</p>
                  </div>
                  <div className="rounded-[22px] border border-border bg-card/70 p-4">
                    <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Оценка страниц</p>
                    <p className="mt-3 text-2xl font-semibold text-navy">{report.insight.estimatedPages}</p>
                  </div>
                  <div className="rounded-[22px] border border-border bg-card/70 p-4">
                    <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Найдено разделов</p>
                    <p className="mt-3 text-2xl font-semibold text-navy">{report.insight.detectedSections.length}</p>
                  </div>
                  <div className="rounded-[22px] border border-border bg-card/70 p-4">
                    <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Пропущено разделов</p>
                    <p className="mt-3 text-2xl font-semibold text-navy">{report.insight.missingSections.length}</p>
                  </div>
                </div>

                <div className="rounded-[22px] border border-border bg-card/70 px-4 py-4 text-sm text-muted-foreground">
                  {report.insight.summary}
                </div>

                <div className="grid gap-4 lg:grid-cols-2">
                  <div className="rounded-[22px] border border-border bg-muted/50 p-4">
                    <p className="font-medium text-navy">Найденные разделы</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {report.insight.detectedSections.length ? (
                        report.insight.detectedSections.map((section) => (
                          <span
                            className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-700"
                            key={section}
                          >
                            {section}
                          </span>
                        ))
                      ) : (
                        <span className="text-sm text-muted-foreground">
                          Автоматический анализ не распознал устойчивые заголовки в документе.
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="rounded-[22px] border border-border bg-muted/50 p-4">
                    <p className="font-medium text-navy">Что стоит добавить</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {report.insight.missingSections.length ? (
                        report.insight.missingSections.map((section) => (
                          <span
                            className="rounded-full bg-rose-100 px-3 py-1 text-xs font-semibold text-rose-700"
                            key={section}
                          >
                            {section}
                          </span>
                        ))
                      ) : (
                        <span className="text-sm text-muted-foreground">
                          Критичных пропусков по каркасу отчета не обнаружено.
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="rounded-[22px] border border-border bg-muted/50 p-4">
                  <p className="font-medium text-navy">Сильные стороны</p>
                  <div className="mt-3 space-y-2">
                    {report.insight.strengths.map((item) => (
                      <div className="flex items-start gap-2 text-sm text-muted-foreground" key={item}>
                        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                        <span>{item}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-[22px] border border-border bg-muted/50 p-4">
                  <p className="font-medium text-navy">Риски и рекомендации</p>
                  <div className="mt-3 space-y-2">
                    {[...report.insight.risks, ...report.insight.recommendations].map((item) => (
                      <div className="flex items-start gap-2 text-sm text-muted-foreground" key={item}>
                        <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-violet" />
                        <span>{item}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-[22px] border border-border bg-muted/50 p-4">
                  <p className="font-medium text-navy">На что похож документ</p>
                  <div className="mt-3 space-y-2">
                    {report.insight.similarityMatches.length ? (
                      report.insight.similarityMatches.map((item) => (
                        <div className="flex items-start gap-2 text-sm text-muted-foreground" key={item}>
                          <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-warning" />
                          <span>{item}</span>
                        </div>
                      ))
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        Явных совпадений с другими работами в базе сейчас не найдено.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div className="mt-5 rounded-[22px] border border-dashed border-border px-4 py-5 text-sm text-muted-foreground">
                Анализ ещё не рассчитан. Нажмите «Пересчитать», чтобы проверить реальную структуру файла, найденные разделы и уровень сходства с другими работами.
              </div>
            )}
          </Card>
        </div>

        <Card className="min-h-[520px]">
          <div className="mb-5 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <CardTitle>Viewer и версии</CardTitle>
              <CardDescription>
                Переключайтесь между версиями, просматривайте PDF или скачивайте DOCX и ZIP.
              </CardDescription>
            </div>
            <div className="flex flex-wrap gap-2">
              {report.versions.map((version, index) => (
                <button
                  className={cn(
                    "rounded-full px-3 py-2 text-xs font-medium transition",
                    selectedVersion?.id === version.id
                      ? "bg-violet text-white"
                      : "bg-muted text-muted-foreground hover:bg-muted/80"
                  )}
                  key={version.id}
                  onClick={() => setSelectedVersion(version)}
                  type="button"
                >
                  {version.note ?? `Версия ${report.versions.length - index}`}
                </button>
              ))}
            </div>
          </div>

          {previewLoading ? (
            <PageLoader label="Проверяем доступность предпросмотра..." />
          ) : previewAvailable && selectedVersion ? (
            <iframe
              className="h-[380px] w-full rounded-[24px] border border-border bg-muted/60 sm:h-[460px] xl:h-[560px]"
              src={getAssetUrl(selectedVersion.fileUrl)}
              title={report.title}
            />
          ) : (
            <div className="flex h-[380px] flex-col items-center justify-center rounded-[24px] border border-dashed border-border bg-muted/60 px-6 text-center sm:h-[460px] xl:h-[560px]">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-card text-violet shadow-soft">
                <FileText className="h-6 w-6" />
              </div>
              <p className="mt-4 text-lg font-semibold text-navy">Инлайн-просмотр недоступен</p>
              <p className="mt-2 max-w-md text-sm text-muted-foreground">
                Для этой версии доступно скачивание. PDF показывается прямо в браузере, а DOCX и ZIP можно открыть локально.
              </p>
              <a
                className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-violet px-4 py-3 text-sm font-medium text-white shadow-soft"
                href={getAssetUrl(selectedVersion?.fileUrl ?? report.fileUrl)}
                target="_blank"
              >
                <Download className="h-4 w-4" />
                Скачать файл
              </a>
            </div>
          )}
        </Card>

        <div className="space-y-5">
          <Card>
            <div className="flex items-center gap-2">
              <Layers3 className="h-4 w-4 text-violet" />
              <CardTitle>История проверки</CardTitle>
            </div>
            <div className="mt-5 space-y-4">
              {activity.map((item) => (
                <div key={item.id} className="relative rounded-2xl border border-border bg-muted/55 px-4 py-4 pl-10 text-sm">
                  <span
                    className={cn(
                      "absolute left-4 top-5 h-3 w-3 rounded-full",
                      item.kind === "comment"
                        ? "bg-warning"
                        : item.kind === "status"
                          ? "bg-emerald-500"
                          : "bg-violet"
                    )}
                  />
                  <p className="font-medium text-navy">{item.title}</p>
                  <p className="mt-1 text-muted-foreground">{item.description}</p>
                  <p className="mt-2 text-xs text-muted-foreground">{formatDate(item.createdAt)}</p>
                </div>
              ))}
            </div>
          </Card>

          {user?.role !== "STUDENT" ? (
            <ReviewReportCard report={report} onUpdated={setReport} />
          ) : null}
        </div>
      </div>

      <Card>
        <div className="flex items-center gap-2">
          <MessageSquareText className="h-4 w-4 text-violet" />
          <CardTitle>Комментарии и коммуникация</CardTitle>
        </div>
        <div className="mt-5 space-y-4">
          {report.comments.length > 0 ? (
            report.comments.map((comment) => (
              <div key={comment.id} className="rounded-2xl border border-border bg-muted/55 px-4 py-4">
                <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
                  <div>
                    <p className="font-medium text-navy">{comment.author.fullName}</p>
                    <p className="text-xs text-muted-foreground">{formatDate(comment.createdAt)}</p>
                  </div>
                  <span className="w-fit rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
                    {ROLE_LABELS[comment.author.role]}
                  </span>
                </div>
                <p className="mt-3 text-sm text-muted-foreground">{comment.text}</p>
              </div>
            ))
          ) : (
            <div className="rounded-2xl border border-dashed border-border px-4 py-6 text-sm text-muted-foreground">
              Комментариев пока нет. Первая обратная связь появится после проверки или вашего сообщения.
            </div>
          )}

          <div className="rounded-[24px] border border-border p-4">
            <div className="mb-3 flex items-center justify-between gap-3">
              <p className="text-sm font-medium text-navy">
                Добавить комментарий к отчету
              </p>
              <span className="rounded-full bg-muted px-3 py-1 text-xs text-muted-foreground">
                Текущий статус: {REPORT_STATUS_LABELS[report.status]}
              </span>
            </div>
            <Textarea
              placeholder="Добавьте комментарий к отчету..."
              value={commentText}
              onChange={(event) => setCommentText(event.target.value)}
            />
            <Button
              className="mt-3"
              disabled={!commentText.trim() || submittingComment}
              onClick={handleCommentSubmit}
            >
              {submittingComment ? "Отправляем..." : "Отправить комментарий"}
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
