import { differenceInCalendarDays } from "date-fns";

export type DeadlineTone = "danger" | "warning" | "success";
export type DeadlineState = "UPCOMING" | "DUE_SOON" | "OVERDUE";

export function getDeadlineMeta(deadline: string, now = new Date()) {
  const deadlineDate = new Date(deadline);
  const diffDays = differenceInCalendarDays(deadlineDate, now);

  if (diffDays < 0) {
    return {
      state: "OVERDUE" as const,
      isOverdue: true,
      isDueSoon: false,
      tone: "danger" as DeadlineTone,
      label: "Срок истек",
      description: "Отправка по заданию уже закрыта"
    };
  }

  if (diffDays <= 2) {
    return {
      state: "DUE_SOON" as const,
      isOverdue: false,
      isDueSoon: true,
      tone: "warning" as DeadlineTone,
      label: diffDays <= 0 ? "Дедлайн сегодня" : `Осталось ${diffDays} дн.`,
      description: "Лучше отправить отчет как можно раньше"
    };
  }

  return {
    state: "UPCOMING" as const,
    isOverdue: false,
    isDueSoon: false,
    tone: "success" as DeadlineTone,
    label: `До дедлайна ${diffDays} дн.`,
    description: "Есть время на подготовку и финальную проверку"
  };
}

export function getDeadlineBadgeClass(tone: DeadlineTone) {
  if (tone === "danger") {
    return "bg-danger/10 text-danger";
  }

  if (tone === "warning") {
    return "bg-warning/10 text-warning";
  }

  return "bg-emerald-100 text-emerald-700";
}
