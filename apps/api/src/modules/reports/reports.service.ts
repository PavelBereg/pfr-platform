import type { ReportStatus, Role } from "@prisma/client";
import { NotificationType } from "@prisma/client";
import { StatusCodes } from "http-status-codes";

import { AppError } from "../../common/errors/app-error.js";
import { normalizeSearch } from "../../common/utils/filters.js";
import { buildMeta, parsePagination } from "../../common/utils/pagination.js";
import { prisma } from "../../lib/prisma.js";
import { emitRealtimeEvent } from "../../realtime/ws.js";
import { createNotification } from "../notifications/notifications.service.js";
import { upsertReportInsight } from "./report-insights.service.js";
import { buildReportOrderBy, isDeadlineExceeded } from "./reports.utils.js";

type CurrentUser = {
  id: string;
  role: Role;
};

const reportInclude = {
  task: {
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
    }
  },
  student: {
    include: {
      group: true
    }
  },
  comments: {
    include: {
      author: {
        select: {
          id: true,
          fullName: true,
          role: true
        }
      }
    },
    orderBy: {
      createdAt: "asc" as const
    }
  },
  versions: {
    orderBy: {
      submittedAt: "desc" as const
    }
  },
  insight: true
};

function getReportWhere(query: {
  search?: string;
  status?: ReportStatus;
  subjectId?: string;
  groupId?: string;
  studentId?: string;
  taskId?: string;
}) {
  const search = normalizeSearch(query.search);

  return {
    status: query.status,
    studentId: query.studentId,
    taskId: query.taskId,
    student: query.groupId
      ? {
          groupId: query.groupId
        }
      : undefined,
    task: query.subjectId
      ? {
          subjectId: query.subjectId
        }
      : undefined,
    OR: search
      ? [
          {
            title: {
              contains: search,
              mode: "insensitive" as const
            }
          },
          {
            student: {
              fullName: {
                contains: search,
                mode: "insensitive" as const
              }
            }
          },
          {
            task: {
              title: {
                contains: search,
                mode: "insensitive" as const
              }
            }
          }
        ]
      : undefined
  };
}

function applyAccessScope(where: Record<string, unknown>, currentUser: CurrentUser) {
  if (currentUser.role === "STUDENT") {
    return {
      ...where,
      studentId: currentUser.id
    };
  }

  if (currentUser.role === "TEACHER") {
    return {
      ...where,
      task: {
        ...(typeof where.task === "object" && where.task ? where.task : {}),
        subject: {
          teacherId: currentUser.id
        }
      }
    };
  }

  return where;
}

async function loadReportOrThrow(reportId: string, currentUser: CurrentUser) {
  const report = await prisma.report.findUnique({
    where: { id: reportId },
    include: reportInclude
  });

  if (!report) {
    throw new AppError(StatusCodes.NOT_FOUND, "Отчет не найден");
  }

  if (
    currentUser.role === "STUDENT" &&
    report.studentId !== currentUser.id
  ) {
    throw new AppError(StatusCodes.FORBIDDEN, "Нет доступа к отчету");
  }

  if (
    currentUser.role === "TEACHER" &&
    report.task.subject.teacherId !== currentUser.id
  ) {
    throw new AppError(StatusCodes.FORBIDDEN, "Нет доступа к отчету");
  }

  return report;
}

export async function listReports(
  query: {
    page?: number;
    limit?: number;
    search?: string;
    status?: ReportStatus;
    subjectId?: string;
    groupId?: string;
    studentId?: string;
    taskId?: string;
    sortBy?: "updatedAt" | "submittedAt" | "title" | "status";
    sortOrder?: "asc" | "desc";
  },
  currentUser: CurrentUser
) {
  const { page, limit, skip } = parsePagination(query);
  const baseWhere = getReportWhere(query);
  const where = applyAccessScope(baseWhere, currentUser);

  const [items, total] = await Promise.all([
    prisma.report.findMany({
      where,
      include: reportInclude,
      skip,
      take: limit,
      orderBy: buildReportOrderBy(query.sortBy, query.sortOrder)
    }),
    prisma.report.count({ where })
  ]);

  return {
    items,
    meta: buildMeta(total, page, limit)
  };
}

export function getReportById(reportId: string, currentUser: CurrentUser) {
  return loadReportOrThrow(reportId, currentUser);
}

export async function submitReport(
  currentUser: CurrentUser,
  input: { title: string; taskId: string; comment?: string },
  fileUrl: string
) {
  if (currentUser.role !== "STUDENT") {
    throw new AppError(StatusCodes.FORBIDDEN, "Только студент может отправлять отчет");
  }

  const task = await prisma.task.findUnique({
    where: { id: input.taskId },
    include: {
      subject: {
        include: {
          teacher: true
        }
      }
    }
  });

  if (!task) {
    throw new AppError(StatusCodes.NOT_FOUND, "Задание не найдено");
  }

  if (isDeadlineExceeded(task.deadline)) {
    throw new AppError(StatusCodes.CONFLICT, "Срок сдачи по этому заданию уже истек");
  }

  const existingReport = await prisma.report.findFirst({
    where: {
      taskId: input.taskId,
      studentId: currentUser.id
    },
    select: {
      id: true
    }
  });

  if (existingReport) {
    throw new AppError(
      StatusCodes.CONFLICT,
      "Отчет по этому заданию уже существует. Используйте повторную отправку в карточке отчета"
    );
  }

  const report = await prisma.report.create({
    data: {
      title: input.title,
      taskId: input.taskId,
      studentId: currentUser.id,
      fileUrl,
      status: "SUBMITTED",
      comments: input.comment
        ? {
            create: {
              authorId: currentUser.id,
              text: input.comment
            }
          }
        : undefined,
      versions: {
        create: {
          fileUrl,
          note: "Первичная отправка"
        }
      }
    },
    include: reportInclude
  });

  await upsertReportInsight(report.id);

  await createNotification({
    userId: task.subject.teacherId,
    title: "Новый отчет на проверке",
    message: `Студент отправил отчет "${input.title}"`,
    type: NotificationType.REVIEW
  });

  emitRealtimeEvent(
    [
      { userId: currentUser.id },
      { userId: task.subject.teacherId }
    ],
    {
      type: "report.updated",
      payload: {
        reportId: report.id,
        status: "SUBMITTED"
      }
    }
  );

  return loadReportOrThrow(report.id, currentUser);
}

export async function reviewReport(
  reportId: string,
  currentUser: CurrentUser,
  input: { status: "IN_REVIEW" | "NEEDS_REVISION" | "ACCEPTED" | "REJECTED"; comment?: string }
) {
  const report = await loadReportOrThrow(reportId, currentUser);

  if (currentUser.role === "STUDENT") {
    throw new AppError(StatusCodes.FORBIDDEN, "Студент не может проверять отчет");
  }

  const updatedReport = await prisma.report.update({
    where: { id: reportId },
    data: {
      status: input.status,
      comments: input.comment
        ? {
            create: {
              authorId: currentUser.id,
              text: input.comment
            }
          }
        : undefined
    },
    include: reportInclude
  });

  await upsertReportInsight(updatedReport.id);

  await createNotification({
    userId: report.studentId,
    title: "Статус отчета изменен",
    message: `Отчет "${report.title}" переведен в статус ${input.status}`,
    type: NotificationType.REVIEW
  });

  emitRealtimeEvent(
    [
      { userId: report.studentId },
      { userId: report.task.subject.teacherId }
    ],
    {
      type: "report.updated",
      payload: {
        reportId: updatedReport.id,
        status: input.status
      }
    }
  );

  return loadReportOrThrow(updatedReport.id, currentUser);
}

export async function resubmitReport(
  reportId: string,
  currentUser: CurrentUser,
  comment: string | undefined,
  fileUrl: string
) {
  const report = await loadReportOrThrow(reportId, currentUser);

  if (currentUser.role !== "STUDENT" || report.studentId !== currentUser.id) {
    throw new AppError(StatusCodes.FORBIDDEN, "Повторная отправка доступна только автору");
  }

  if (!["NEEDS_REVISION", "REJECTED"].includes(report.status)) {
    throw new AppError(
      StatusCodes.CONFLICT,
      "Повторная отправка доступна только после замечаний или отклонения"
    );
  }

  if (isDeadlineExceeded(report.task.deadline)) {
    throw new AppError(StatusCodes.CONFLICT, "Срок сдачи по этому заданию уже истек");
  }

  const updatedReport = await prisma.report.update({
    where: { id: reportId },
    data: {
      fileUrl,
      status: "SUBMITTED",
      comments: comment
        ? {
            create: {
              authorId: currentUser.id,
              text: comment
            }
          }
        : undefined,
      versions: {
        create: {
          fileUrl,
          note: "Повторная отправка после доработки"
        }
      }
    },
    include: reportInclude
  });

  await upsertReportInsight(updatedReport.id);

  await createNotification({
    userId: updatedReport.task.subject.teacherId,
    title: "Отчет отправлен повторно",
    message: `Студент повторно отправил отчет "${updatedReport.title}"`,
    type: NotificationType.REVIEW
  });

  emitRealtimeEvent(
    [
      { userId: currentUser.id },
      { userId: updatedReport.task.subject.teacherId }
    ],
    {
      type: "report.updated",
      payload: {
        reportId: updatedReport.id,
        status: "SUBMITTED"
      }
    }
  );

  return loadReportOrThrow(updatedReport.id, currentUser);
}

export async function recalculateReportInsight(reportId: string, currentUser: CurrentUser) {
  const report = await loadReportOrThrow(reportId, currentUser);
  const insight = await upsertReportInsight(report.id);

  if (insight) {
    emitRealtimeEvent(
      [
        { userId: report.studentId },
        { userId: report.task.subject.teacherId }
      ],
      {
        type: "report.insight.updated",
        payload: {
          reportId: report.id,
          structureScore: insight.structureScore,
          plagiarismScore: insight.plagiarismScore
        }
      }
    );
  }

  return loadReportOrThrow(report.id, currentUser);
}
