export type DeadlineState = "UPCOMING" | "DUE_SOON" | "OVERDUE";

export function getDeadlineState(deadline: string | Date, now = new Date()): DeadlineState {
  const deadlineDate = new Date(deadline);
  const diffMs = deadlineDate.getTime() - now.getTime();
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

  if (diffMs < 0) {
    return "OVERDUE";
  }

  if (diffDays <= 2) {
    return "DUE_SOON";
  }

  return "UPCOMING";
}
