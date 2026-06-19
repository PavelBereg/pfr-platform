import { NotificationType } from "@prisma/client";
import { StatusCodes } from "http-status-codes";

import { AppError } from "../../common/errors/app-error.js";
import { prisma } from "../../lib/prisma.js";
import { emitRealtimeEvent } from "../../realtime/ws.js";
import { createNotification } from "../notifications/notifications.service.js";
import { upsertReportInsight } from "../reports/report-insights.service.js";

export async function listComments(reportId: string, currentUser: { id: string; role: string }) {
  const report = await prisma.report.findUnique({
    where: { id: reportId },
    include: {
      task: {
        include: {
          subject: true
        }
      }
    }
  });

  if (!report) {
    throw new AppError(StatusCodes.NOT_FOUND, "Отчет не найден");
  }

  if (currentUser.role === "STUDENT" && report.studentId !== currentUser.id) {
    throw new AppError(StatusCodes.FORBIDDEN, "Нет доступа к комментариям");
  }

  if (currentUser.role === "TEACHER" && report.task.subject.teacherId !== currentUser.id) {
    throw new AppError(StatusCodes.FORBIDDEN, "Нет доступа к комментариям");
  }

  return prisma.comment.findMany({
    where: { reportId },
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
      createdAt: "asc"
    }
  });
}

export async function createComment(
  input: { reportId: string; text: string },
  currentUser: { id: string; role: string }
) {
  const report = await prisma.report.findUnique({
    where: { id: input.reportId },
    include: {
      task: {
        include: {
          subject: true
        }
      }
    }
  });

  if (!report) {
    throw new AppError(StatusCodes.NOT_FOUND, "Отчет не найден");
  }

  if (currentUser.role === "STUDENT" && report.studentId !== currentUser.id) {
    throw new AppError(StatusCodes.FORBIDDEN, "Нет доступа к комментированию");
  }

  if (currentUser.role === "TEACHER" && report.task.subject.teacherId !== currentUser.id) {
    throw new AppError(StatusCodes.FORBIDDEN, "Нет доступа к комментированию");
  }

  const comment = await prisma.comment.create({
    data: {
      reportId: input.reportId,
      authorId: currentUser.id,
      text: input.text
    },
    include: {
      author: {
        select: {
          id: true,
          fullName: true,
          role: true
        }
      }
    }
  });

  await createNotification({
    userId: currentUser.role === "STUDENT" ? report.task.subject.teacherId : report.studentId,
    title: "Новый комментарий к отчету",
    message: input.text,
    type: NotificationType.COMMENT
  });

  await upsertReportInsight(report.id);

  emitRealtimeEvent(
    [
      { userId: report.studentId },
      { userId: report.task.subject.teacherId }
    ],
    {
      type: "report.updated",
      payload: {
        reportId: report.id,
        status: report.status
      }
    }
  );

  return comment;
}
