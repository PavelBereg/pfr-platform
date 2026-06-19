import { Role } from "@prisma/client";
import { StatusCodes } from "http-status-codes";

import { AppError } from "../../common/errors/app-error.js";
import { prisma } from "../../lib/prisma.js";

async function ensureTeacher(teacherId: string) {
  const teacher = await prisma.user.findUnique({
    where: { id: teacherId },
    select: {
      id: true,
      role: true
    }
  });

  if (!teacher || teacher.role !== Role.TEACHER) {
    throw new AppError(StatusCodes.NOT_FOUND, "Преподаватель не найден");
  }
}

export function listSubjects() {
  return prisma.subject.findMany({
    include: {
      teacher: {
        select: {
          id: true,
          fullName: true,
          email: true
        }
      },
      _count: {
        select: {
          tasks: true
        }
      }
    },
    orderBy: {
      name: "asc"
    }
  });
}

export async function createSubject(data: { name: string; description?: string; teacherId: string }) {
  await ensureTeacher(data.teacherId);

  return prisma.subject.create({
    data,
    include: {
      teacher: {
        select: {
          id: true,
          fullName: true,
          email: true
        }
      },
      _count: {
        select: {
          tasks: true
        }
      }
    }
  });
}

export async function updateSubject(
  id: string,
  data: { name: string; description?: string; teacherId: string }
) {
  await ensureTeacher(data.teacherId);

  return prisma.subject.update({
    where: { id },
    data,
    include: {
      teacher: {
        select: {
          id: true,
          fullName: true,
          email: true
        }
      },
      _count: {
        select: {
          tasks: true
        }
      }
    }
  });
}

export async function deleteSubject(id: string) {
  const subject = await prisma.subject.findUnique({
    where: { id },
    include: {
      _count: {
        select: {
          tasks: true
        }
      }
    }
  });

  if (!subject) {
    throw new AppError(StatusCodes.NOT_FOUND, "Дисциплина не найдена");
  }

  if (subject._count.tasks > 0) {
    throw new AppError(
      StatusCodes.CONFLICT,
      "Нельзя удалить дисциплину, пока к ней привязаны дедлайны и задания"
    );
  }

  return prisma.subject.delete({
    where: { id }
  });
}
