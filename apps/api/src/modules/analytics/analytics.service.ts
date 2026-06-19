import { ReportStatus, Role } from "@prisma/client";

import { prisma } from "../../lib/prisma.js";
import { getDeadlineState } from "../tasks/tasks.utils.js";

type CurrentUser = {
  id: string;
  role: Role;
};

export async function getAnalytics(currentUser: CurrentUser) {
  const where =
    currentUser.role === Role.STUDENT
      ? { studentId: currentUser.id }
      : currentUser.role === Role.TEACHER
        ? {
            task: {
              subject: {
                teacherId: currentUser.id
              }
            }
          }
        : {};

  const reports = await prisma.report.findMany({
    where,
    include: {
      task: {
        include: {
          subject: true
        }
      },
      student: {
        select: {
          fullName: true,
          group: {
            select: {
              name: true
            }
          }
        }
      }
    }
  });

  const total = reports.length;
  const byStatus = Object.values(ReportStatus).map((status) => ({
    status,
    count: reports.filter((report) => report.status === status).length
  }));
  const submittedCount = byStatus.find((item) => item.status === ReportStatus.SUBMITTED)?.count ?? 0;
  const inReviewCount = byStatus.find((item) => item.status === ReportStatus.IN_REVIEW)?.count ?? 0;
  const needsRevisionCount =
    byStatus.find((item) => item.status === ReportStatus.NEEDS_REVISION)?.count ?? 0;
  const acceptedCount = byStatus.find((item) => item.status === ReportStatus.ACCEPTED)?.count ?? 0;
  const rejectedCount = byStatus.find((item) => item.status === ReportStatus.REJECTED)?.count ?? 0;

  const bySubject = Array.from(
    reports.reduce((acc, report) => {
      const key = report.task.subject.name;
      acc.set(key, (acc.get(key) ?? 0) + 1);
      return acc;
    }, new Map<string, number>())
  ).map(([name, count]) => ({
    name,
    count
  }));

  const byMonth = Array.from({ length: 6 }).map((_value, index) => {
    const date = new Date();
    date.setMonth(date.getMonth() - (5 - index));
    const monthKey = `${date.getFullYear()}-${date.getMonth()}`;
    return {
      label: date.toLocaleString("ru-RU", { month: "short" }),
      value: reports.filter((report) => {
        const reportDate = new Date(report.submittedAt);
        return `${reportDate.getFullYear()}-${reportDate.getMonth()}` === monthKey;
      }).length
    };
  });

  const deadlines = await prisma.task.findMany({
    where:
      currentUser.role === Role.STUDENT
        ? {
            reports: {
              some: {
                studentId: currentUser.id
              }
            }
          }
        : currentUser.role === Role.TEACHER
        ? {
            subject: {
              teacherId: currentUser.id
            }
          }
        : undefined,
    include: {
      subject: {
        include: {
          teacher: {
            select: {
              id: true,
              fullName: true,
              email: true
            }
          }
        }
      }
    },
    orderBy: {
      deadline: "asc"
    },
    take: 8
  });
  const deadlineHealth = deadlines.reduce(
    (accumulator, task) => {
      const state = getDeadlineState(task.deadline);

      if (state === "UPCOMING") {
        accumulator.upcoming += 1;
      }

      if (state === "DUE_SOON") {
        accumulator.dueSoon += 1;
      }

      if (state === "OVERDUE") {
        accumulator.overdue += 1;
      }

      return accumulator;
    },
    {
      upcoming: 0,
      dueSoon: 0,
      overdue: 0
    }
  );

  const acceptedRate = total > 0 ? Math.round((acceptedCount / total) * 100) : 0;

  const topEntities =
    currentUser.role === Role.STUDENT
      ? bySubject
          .slice()
          .sort((left, right) => right.count - left.count)
          .slice(0, 4)
          .map((item) => ({
            label: item.name,
            value: item.count,
            description: "Отправок по дисциплине"
          }))
      : Array.from(
          reports.reduce((accumulator, report) => {
            const key = report.student.fullName;
            accumulator.set(key, (accumulator.get(key) ?? 0) + 1);
            return accumulator;
          }, new Map<string, number>())
        )
          .sort((left, right) => right[1] - left[1])
          .slice(0, 4)
          .map(([label, value]) => ({
            label,
            value,
            description:
              currentUser.role === Role.TEACHER
                ? "Работ от закрепленного студента"
                : "Отправок в системе"
          }));

  const adminCounts =
    currentUser.role === Role.ADMIN
      ? await Promise.all([
          prisma.user.count(),
          prisma.user.count({
            where: {
              role: Role.TEACHER
            }
          }),
          prisma.subject.count()
        ])
      : null;

  const roleSummary =
    currentUser.role === Role.STUDENT
      ? {
          headline: "Личный трек успеваемости",
          subheadline: "Следите за тем, сколько работ уже принято и какие дедлайны требуют внимания.",
          cards: [
            {
              label: "Успешность",
              value: acceptedRate,
              description: "Процент принятых работ",
              accent: "#10B981"
            },
            {
              label: "Скоро сдача",
              value: deadlineHealth.dueSoon,
              description: "Дедлайны в ближайшие 48 часов",
              accent: "#F59E0B"
            },
            {
              label: "Просрочено",
              value: deadlineHealth.overdue,
              description: "Требует немедленного внимания",
              accent: "#EF4444"
            },
            {
              label: "Отправлено",
              value: submittedCount + inReviewCount,
              description: "Работы в активном цикле проверки",
              accent: "#5B5CE2"
            }
          ]
        }
      : currentUser.role === Role.TEACHER
        ? {
            headline: "Нагрузка преподавателя",
            subheadline: "Очередь проверки, риски по дедлайнам и концентрация активности студентов.",
            cards: [
              {
                label: "Новая очередь",
                value: submittedCount,
                description: "Отчеты, ожидающие первого решения",
                accent: "#5B5CE2"
              },
              {
                label: "В проверке",
                value: inReviewCount,
                description: "Работы на текущем цикле review",
                accent: "#F59E0B"
              },
              {
                label: "Скоро дедлайн",
                value: deadlineHealth.dueSoon,
                description: "Активные задания под риском срыва",
                accent: "#EF4444"
              },
              {
                label: "Принято",
                value: acceptedCount,
                description: "Успешно закрытые работы",
                accent: "#10B981"
              }
            ]
          }
        : {
            headline: "Системный срез платформы",
            subheadline: "Глобальные метрики пользователей, преподавателей и дисциплин с акцентом на устойчивость процессов.",
            cards: [
              {
                label: "Пользователи",
                value: adminCounts?.[0] ?? 0,
                description: "Все учетные записи в системе",
                accent: "#1F2A5A"
              },
              {
                label: "Преподаватели",
                value: adminCounts?.[1] ?? 0,
                description: "Активные проверяющие",
                accent: "#5B5CE2"
              },
              {
                label: "Дисциплины",
                value: adminCounts?.[2] ?? 0,
                description: "Предметы с процессом отчетности",
                accent: "#10B981"
              },
              {
                label: "Просрочено",
                value: deadlineHealth.overdue,
                description: "Дедлайны, требующие вмешательства",
                accent: "#EF4444"
              }
            ]
          };

  return {
    role: currentUser.role,
    totals: {
      totalReports: total,
      accepted: acceptedCount,
      inReview: submittedCount + inReviewCount,
      needsRevision: needsRevisionCount
    },
    acceptedRate,
    deadlineHealth,
    reviewPipeline: {
      submitted: submittedCount,
      inReview: inReviewCount,
      needsRevision: needsRevisionCount,
      accepted: acceptedCount,
      rejected: rejectedCount
    },
    roleSummary,
    topEntities,
    byStatus,
    bySubject,
    byMonth,
    deadlines
  };
}
