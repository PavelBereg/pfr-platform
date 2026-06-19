import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { AnalyticsOverview, Role } from "@/types";

const getMock = vi.fn();

vi.mock("@/lib/api", () => ({
  api: {
    get: getMock
  }
}));

vi.mock("recharts", () => {
  const MockChart = ({ children }: { children?: React.ReactNode }) => <div>{children}</div>;
  const MockPrimitive = ({ children }: { children?: React.ReactNode }) => <div>{children}</div>;

  return {
    ResponsiveContainer: MockChart,
    PieChart: MockChart,
    Pie: MockPrimitive,
    Cell: MockPrimitive,
    Tooltip: MockPrimitive,
    Legend: MockPrimitive,
    LineChart: MockChart,
    Line: MockPrimitive,
    CartesianGrid: MockPrimitive,
    XAxis: MockPrimitive,
    YAxis: MockPrimitive,
    BarChart: MockChart,
    Bar: MockPrimitive
  };
});

const AnalyticsPage = (await import("./page")).default;

function makeAnalytics(role: Role, headline: string): AnalyticsOverview {
  return {
    role,
    totals: {
      totalReports: 12,
      accepted: 5,
      inReview: 4,
      needsRevision: 2
    },
    acceptedRate: 42,
    deadlineHealth: {
      upcoming: 3,
      dueSoon: 2,
      overdue: 1
    },
    reviewPipeline: {
      submitted: 2,
      inReview: 2,
      needsRevision: 1,
      accepted: 5,
      rejected: 2
    },
    roleSummary: {
      headline,
      subheadline: "Тестовый подзаголовок",
      cards: [
        {
          label: "Тестовая метрика",
          value: 7,
          description: "Описание",
          accent: "#5B5CE2"
        }
      ]
    },
    topEntities: [
      {
        label: "Веб-разработка",
        value: 4,
        description: "Фокус"
      }
    ],
    byStatus: [
      { status: "SUBMITTED", count: 2 },
      { status: "ACCEPTED", count: 5 }
    ],
    bySubject: [
      {
        name: "Веб-разработка",
        count: 4
      }
    ],
    byMonth: [
      { label: "янв.", value: 1 },
      { label: "февр.", value: 2 }
    ],
    deadlines: [
      {
        id: "task-1",
        title: "Отчет по практике",
        description: "Описание",
        deadline: "2026-06-12T10:00:00.000Z",
        attachments: [],
        subject: {
          id: "subject-1",
          name: "Веб-разработка",
          teacherId: "teacher-1",
          teacher: {
            id: "teacher-1",
            fullName: "Петров П.П."
          }
        },
        _count: {
          reports: 2
        }
      }
    ]
  };
}

describe("analytics page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it.each([
    ["STUDENT", "Личный трек успеваемости"],
    ["TEACHER", "Нагрузка преподавателя"],
    ["ADMIN", "Системный срез платформы"]
  ] satisfies Array<[Role, string]>)("renders role headline for %s", async (role, headline) => {
    getMock.mockResolvedValueOnce(makeAnalytics(role, headline));

    render(<AnalyticsPage />);

    await waitFor(() => {
      expect(screen.getByText(headline)).toBeTruthy();
    });

    expect(screen.getByText("Ближайшие дедлайны")).toBeTruthy();
    expect(screen.getByText("Pipeline проверки")).toBeTruthy();
  });
});
