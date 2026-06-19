import { describe, expect, it } from "vitest";

import { buildReportActivity } from "./report-activity";
import type { Report } from "@/types";

const report = {
  id: "report-1",
  title: "Отчет",
  fileUrl: "/uploads/report.pdf",
  status: "NEEDS_REVISION",
  submittedAt: "2026-06-01T10:00:00.000Z",
  updatedAt: "2026-06-03T10:00:00.000Z",
  taskId: "task-1",
  task: {
    id: "task-1",
    title: "Практика",
    description: "Описание",
    deadline: "2026-06-20T10:00:00.000Z",
    attachments: [],
    subject: {
      id: "subject-1",
      name: "Веб",
      teacherId: "teacher-1",
      teacher: {
        id: "teacher-1",
        fullName: "Петров П.П."
      }
    }
  },
  studentId: "student-1",
  student: {
    id: "student-1",
    fullName: "Иванов И.И.",
    email: "student@example.com",
    role: "STUDENT"
  },
  comments: [
    {
      id: "comment-1",
      text: "Добавьте список литературы",
      createdAt: "2026-06-02T10:00:00.000Z",
      author: {
        id: "teacher-1",
        fullName: "Петров П.П.",
        role: "TEACHER"
      }
    }
  ],
  versions: [
    {
      id: "version-1",
      fileUrl: "/uploads/report-v1.pdf",
      submittedAt: "2026-06-01T10:00:00.000Z",
      note: "Первая версия"
    }
  ]
} as Report;

describe("report activity", () => {
  it("builds combined timeline from versions, comments and status", () => {
    const timeline = buildReportActivity(report);

    expect(timeline).toHaveLength(3);
    expect(timeline[0]?.kind).toBe("status");
  });
});
