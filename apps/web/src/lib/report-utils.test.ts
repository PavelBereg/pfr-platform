import { describe, expect, it } from "vitest";

import {
  buildReportListQuery,
  canPreviewReport,
  formatFileSize,
  getDeadlineMeta,
  validateReportFile
} from "./report-utils";

describe("report utils", () => {
  it("builds report list query without empty filters", () => {
    expect(
      buildReportListQuery({
        page: 2,
        limit: 10,
        search: "Практика",
        status: "IN_REVIEW",
        subjectId: "",
        groupId: "",
        studentId: "",
        sortBy: "title",
        sortOrder: "asc"
      })
    ).toBe("page=2&limit=10&search=%D0%9F%D1%80%D0%B0%D0%BA%D1%82%D0%B8%D0%BA%D0%B0&status=IN_REVIEW&sortBy=title&sortOrder=asc");
  });

  it("calculates overdue deadline state", () => {
    const result = getDeadlineMeta("2024-01-01T00:00:00.000Z", new Date("2024-01-03T00:00:00.000Z"));

    expect(result.isOverdue).toBe(true);
    expect(result.label).toBe("Срок истек");
  });

  it("checks preview support by file extension", () => {
    expect(canPreviewReport("/uploads/report.pdf")).toBe(true);
    expect(canPreviewReport("/uploads/report.docx")).toBe(false);
  });

  it("validates file size and extension", () => {
    const validFile = new File(["demo"], "report.pdf", { type: "application/pdf" });
    const invalidFile = new File(["demo"], "image.png", { type: "image/png" });

    expect(validateReportFile(validFile)).toBeNull();
    expect(validateReportFile(invalidFile)).toBe("Допустимы только PDF, DOCX или ZIP");
  });

  it("formats file size for UI", () => {
    expect(formatFileSize(1_536_000)).toBe("1.5 МБ");
  });
});
