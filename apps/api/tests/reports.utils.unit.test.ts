import { describe, expect, it } from "vitest";

import {
  buildReportOrderBy,
  isDeadlineExceeded,
  validateReportUpload
} from "../src/modules/reports/reports.utils.js";

describe("reports utils", () => {
  it("builds default order by updatedAt desc", () => {
    expect(buildReportOrderBy()).toEqual({
      updatedAt: "desc"
    });
  });

  it("builds title sort order", () => {
    expect(buildReportOrderBy("title", "asc")).toEqual({
      title: "asc"
    });
  });

  it("detects expired deadlines", () => {
    expect(isDeadlineExceeded(new Date("2024-01-01T00:00:00.000Z"), new Date("2024-01-02T00:00:00.000Z"))).toBe(true);
    expect(isDeadlineExceeded(new Date("2024-01-03T00:00:00.000Z"), new Date("2024-01-02T00:00:00.000Z"))).toBe(false);
  });

  it("validates supported upload types", () => {
    expect(
      validateReportUpload({
        mimetype: "application/pdf",
        originalname: "report.pdf"
      })
    ).toBeNull();
  });

  it("rejects unsupported upload types", () => {
    expect(
      validateReportUpload({
        mimetype: "image/png",
        originalname: "image.png"
      })
    ).toBe("Допустимы только файлы PDF, DOCX или ZIP");
  });
});
