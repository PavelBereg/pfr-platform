import { StatusCodes } from "http-status-codes";
import { Role } from "@prisma/client";

import { AppError } from "../../common/errors/app-error.js";
import { normalizeSearch } from "../../common/utils/filters.js";
import { buildMeta, parsePagination } from "../../common/utils/pagination.js";
import { prisma } from "../../lib/prisma.js";

export async function listUsers(query: {
  page?: number;
  limit?: number;
  search?: string;
  role?: Role;
  groupId?: string;
  archived?: "active" | "archived" | "all";
}) {
  const { page, limit, skip } = parsePagination(query);
  const search = normalizeSearch(query.search);
  const where = {
    role: query.role,
    groupId: query.groupId,
    isArchived:
      query.archived === "all" ? undefined : query.archived === "archived" ? true : false,
    OR: search
      ? [
          {
            fullName: {
              contains: search,
              mode: "insensitive" as const
            }
          },
          {
            email: {
              contains: search,
              mode: "insensitive" as const
            }
          }
        ]
      : undefined
  };

  const [items, total] = await Promise.all([
    prisma.user.findMany({
      where,
      select: {
        id: true,
        fullName: true,
        email: true,
        telegramHandle: true,
        role: true,
        isArchived: true,
        archivedAt: true,
        createdAt: true,
        group: {
          select: {
            id: true,
            name: true
          }
        }
      },
      skip,
      take: limit,
      orderBy: {
        createdAt: "desc"
      }
    }),
    prisma.user.count({ where })
  ]);

  return {
    items,
    meta: buildMeta(total, page, limit)
  };
}

export async function getUserProfile(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      fullName: true,
      email: true,
      telegramHandle: true,
      role: true,
      isArchived: true,
      archivedAt: true,
      createdAt: true,
      group: {
        select: {
          id: true,
          name: true
        }
      }
    }
  });

  if (!user) {
    throw new AppError(StatusCodes.NOT_FOUND, "Пользователь не найден");
  }

  return user;
}

export async function updateProfile(userId: string, data: { fullName?: string; telegramHandle?: string | null }) {
  return prisma.user.update({
    where: { id: userId },
    data,
    select: {
      id: true,
      fullName: true,
      email: true,
      telegramHandle: true,
      role: true,
      isArchived: true,
      archivedAt: true,
      group: {
        select: {
          id: true,
          name: true
        }
      }
    }
  });
}
