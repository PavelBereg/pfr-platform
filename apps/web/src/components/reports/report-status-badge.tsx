import { Badge } from "@/components/ui/badge";
import { REPORT_STATUS_LABELS } from "@/lib/constants";
import type { ReportStatus } from "@/types";

const variants: Record<ReportStatus, "default" | "warning" | "danger" | "success" | "violet"> = {
  DRAFT: "default",
  SUBMITTED: "violet",
  IN_REVIEW: "warning",
  NEEDS_REVISION: "danger",
  ACCEPTED: "success",
  REJECTED: "danger"
};

export function ReportStatusBadge({
  status,
  testId
}: {
  status: ReportStatus;
  testId?: string;
}) {
  return (
    <Badge data-testid={testId} variant={variants[status]}>
      {REPORT_STATUS_LABELS[status]}
    </Badge>
  );
}
