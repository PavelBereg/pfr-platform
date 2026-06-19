import { StatusCodes } from "http-status-codes";

import { AppError } from "../../common/errors/app-error.js";
import { prisma } from "../../lib/prisma.js";

export function listGroups() {
  return prisma.group.findMany({
    include: {
      _count: {
        select: {
          users: true
        }
      }
    },
    orderBy: {
      name: "asc"
    }
  });
}

export function createGroup(data: { name: string }) {
  return prisma.group.create({
    data,
    include: {
      _count: {
        select: {
          users: true
        }
      }
    }
  });
}

export function updateGroup(id: string, data: { name: string }) {
  return prisma.group.update({
    where: { id },
    data,
    include: {
      _count: {
        select: {
          users: true
        }
      }
    }
  });
}

export async function deleteGroup(id: string) {
  const group = await prisma.group.findUnique({
    where: { id },
    include: {
      _count: {
        select: {
          users: true
        }
      }
    }
  });

  if (!group) {
    throw new AppError(StatusCodes.NOT_FOUND, "Группа не найдена");
  }

  if (group._count.users > 0) {
    throw new AppError(
      StatusCodes.CONFLICT,
      "Нельзя удалить группу, пока в ней есть закрепленные пользователи"
    );
  }

  return prisma.group.delete({
    where: { id }
  });
}
