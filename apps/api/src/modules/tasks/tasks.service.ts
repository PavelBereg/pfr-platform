import { Role } from "@prisma/client";
import { StatusCodes } from "http-status-codes";

import { AppError } from "../../common/errors/app-error.js";
import { normalizeSearch } from "../../common/utils/filters.js";
import { buildMeta, parsePagination } from "../../common/utils/pagination.js";
import { prisma } from "../../lib/prisma.js";
import { getDeadlineState } from "./tasks.utils.js";

function taskInclude() {
  return {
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
    },
    _count: {
      select: {
        reports: true
      }
    }
  };
}

async function ensureTaskSubjectAccess(
  subjectId: string,
  currentUser: { id: string; role: Role }
) {
  const subject = await prisma.subject.findUnique({
    where: { id: subjectId },
    select: {
      id: true,
      teacherId: true
    }
  });

  if (!subject) {
    throw new AppError(StatusCodes.NOT_FOUND, "Дисциплина не найдена");
  }

  if (currentUser.role === Role.TEACHER && subject.teacherId !== currentUser.id) {
    throw new AppError(StatusCodes.FORBIDDEN, "Преподаватель не может менять чужие дедлайны");
  }
}

export async function listTasks(
  query: {
    page?: number;
    limit?: number;
    search?: string;
    subjectId?: string;
    deadlineState?: "UPCOMING" | "DUE_SOON" | "OVERDUE";
  },
  currentUser: { id: string; role: Role }
) {
  const { page, limit, skip } = parsePagination(query);
  const search = normalizeSearch(query.search);
  const deadlineNow = new Date();
  const where = {
    subjectId: query.subjectId,
    subject:
      currentUser.role === Role.TEACHER
        ? {
            teacherId: currentUser.id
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
            description: {
              contains: search,
              mode: "insensitive" as const
            }
          }
        ]
      : undefined
  };

  const items = await prisma.task.findMany({
    where,
    include: taskInclude(),
    orderBy: {
      deadline: "asc"
    }
  });

  const filteredItems = query.deadlineState
    ? items.filter((task) => getDeadlineState(task.deadline, deadlineNow) === query.deadlineState)
    : items;
  const paginatedItems = filteredItems.slice(skip, skip + limit);

  return {
    items: paginatedItems,
    meta: buildMeta(filteredItems.length, page, limit)
  };
}

export async function getTaskById(id: string, currentUser: { id: string; role: Role }) {
  const task = await prisma.task.findUnique({
    where: { id },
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
      },
      reports: {
        select: {
          id: true,
          title: true,
          status: true,
          submittedAt: true,
          student: {
            select: {
              id: true,
              fullName: true
            }
          }
        }
      }
    }
  });

  if (!task) {
    throw new AppError(StatusCodes.NOT_FOUND, "Задание не найдено");
  }

  if (currentUser.role === Role.TEACHER && task.subject.teacher.id !== currentUser.id) {
    throw new AppError(StatusCodes.FORBIDDEN, "Нет доступа к этому заданию");
  }

  return task;
}

export async function createTask(
  data: {
  title: string;
  description: string;
  requirements?: string;
  subjectId: string;
  deadline: string;
  attachments: string[];
  },
  currentUser: { id: string; role: Role }
) {
  await ensureTaskSubjectAccess(data.subjectId, currentUser);

  return prisma.task.create({
    data: {
      ...data,
      deadline: new Date(data.deadline)
    },
    include: taskInclude()
  });
}

export async function updateTask(
  id: string,
  data: {
    title: string;
    description: string;
    requirements?: string;
    subjectId: string;
    deadline: string;
    attachments: string[];
  },
  currentUser: { id: string; role: Role }
) {
  await ensureTaskSubjectAccess(data.subjectId, currentUser);

  return prisma.task.update({
    where: { id },
    data: {
      ...data,
      deadline: new Date(data.deadline)
    },
    include: taskInclude()
  });
}

export async function deleteTask(id: string, currentUser: { id: string; role: Role }) {
  const task = await prisma.task.findUnique({
    where: { id },
    select: {
      id: true,
      subject: {
        select: {
          teacherId: true
        }
      },
      _count: {
        select: {
          reports: true
        }
      }
    }
  });

  if (!task) {
    throw new AppError(StatusCodes.NOT_FOUND, "Задание не найдено");
  }

  if (currentUser.role === Role.TEACHER && task.subject.teacherId !== currentUser.id) {
    throw new AppError(StatusCodes.FORBIDDEN, "Нет доступа к удалению этого дедлайна");
  }

  if (task._count.reports > 0) {
    throw new AppError(
      StatusCodes.CONFLICT,
      "Нельзя удалить дедлайн, пока по нему уже есть отправленные отчеты"
    );
  }

  return prisma.task.delete({
    where: { id }
  });
}
