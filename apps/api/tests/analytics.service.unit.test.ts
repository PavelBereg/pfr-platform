import { beforeEach, describe, expect, it, vi } from "vitest";

const reportFindMany = vi.fn();
const taskFindMany = vi.fn();
const userCount = vi.fn();
const subjectCount = vi.fn();

vi.mock("../src/lib/prisma.js", () => ({
  prisma: {
    report: {
      findMany: reportFindMany
    },
    task: {
      findMany: taskFindMany
    },
    user: {
      count: userCount
    },
    subject: {
      count: subjectCount
    }
  }
}));

const { getAnalytics } = await import("../src/modules/analytics/analytics.service.js");

describe("analytics service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    reportFindMany.mockResolvedValue([]);
    taskFindMany.mockResolvedValue([]);
  });

  it("filters student analytics by student id", async () => {
    await getAnalytics({
      id: "student-1",
      role: "STUDENT"
    });

    expect(reportFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          studentId: "student-1"
        }
      })
    );
  });

  it("collects admin counts for global overview", async () => {
    userCount.mockResolvedValueOnce(12).mockResolvedValueOnce(3);
    subjectCount.mockResolvedValueOnce(5);

    const result = await getAnalytics({
      id: "admin-1",
      role: "ADMIN"
    });

    expect(userCount).toHaveBeenCalledTimes(2);
    expect(subjectCount).toHaveBeenCalledTimes(1);
    expect(result.roleSummary.headline).toBe("Системный срез платформы");
    expect(result.roleSummary.cards[0]?.value).toBe(12);
  });
});
