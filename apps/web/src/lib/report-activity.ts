import { REPORT_STATUS_LABELS, ROLE_LABELS } from "@/lib/constants";
import { formatDate } from "@/lib/utils";
import type { Report } from "@/types";

export type ReportActivityItem = {
  id: string;
  title: string;
  description: string;
  createdAt: string;
  kind: "version" | "comment" | "status";
};

export function buildReportActivity(report: Report): ReportActivityItem[] {
  const versionEvents = report.versions.map((version) => ({
    id: `version-${version.id}`,
    title: version.note ?? "Новая версия отчета",
    description: `Файл версии добавлен ${formatDate(version.submittedAt)}`,
    createdAt: version.submittedAt,
    kind: "version" as const
  }));

  const commentEvents = report.comments.map((comment) => ({
    id: `comment-${comment.id}`,
    title: `${ROLE_LABELS[comment.author.role]} оставил комментарий`,
    description: comment.text,
    createdAt: comment.createdAt,
    kind: "comment" as const
  }));

  const statusEvent = {
    id: `status-${report.id}`,
    title: "Текущий статус проверки",
    description: REPORT_STATUS_LABELS[report.status],
    createdAt: report.updatedAt,
    kind: "status" as const
  };

  return [...versionEvents, ...commentEvents, statusEvent].sort(
    (left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime()
  );
}
