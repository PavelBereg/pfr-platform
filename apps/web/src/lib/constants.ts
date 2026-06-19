import type { ReportStatus, Role } from "@/types";

export const ROLE_LABELS: Record<Role, string> = {
  STUDENT: "Студент",
  TEACHER: "Преподаватель",
  ADMIN: "Администратор"
};

export const REPORT_STATUS_LABELS: Record<ReportStatus, string> = {
  DRAFT: "Черновик",
  SUBMITTED: "Отправлен",
  IN_REVIEW: "На проверке",
  NEEDS_REVISION: "Требует доработки",
  ACCEPTED: "Принят",
  REJECTED: "Отклонен"
};
