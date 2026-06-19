import { Role } from "@prisma/client";
import { StatusCodes } from "http-status-codes";

import { AppError } from "../../common/errors/app-error.js";
import { normalizeSearch } from "../../common/utils/filters.js";
import { hashPassword } from "../../common/utils/password.js";
import { prisma } from "../../lib/prisma.js";

const adminUserSelect = {
  id: true,
  fullName: true,
  email: true,
  telegramHandle: true,
  role: true,
  groupId: true,
  isArchived: true,
  archivedAt: true,
  createdAt: true,
  group: {
    select: {
      id: true,
      name: true
    }
  }
} as const;

type AdminUserInput = {
  fullName: string;
  email: string;
  password?: string;
  telegramHandle?: string | null;
  role: Role;
  groupId?: string | null;
};

type AdminUserQuery = {
  search?: string;
  role?: Role | string;
  groupId?: string;
  archived?: "active" | "archived" | "all" | string;
};

function buildAdminUsersWhere(query: AdminUserQuery) {
  const search = normalizeSearch(query.search);

  return {
    role: query.role && Object.values(Role).includes(query.role as Role) ? (query.role as Role) : undefined,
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
          },
          {
            group: {
              name: {
                contains: search,
                mode: "insensitive" as const
              }
            }
          }
        ]
      : undefined
  };
}

async function ensureStudentGroupExists(groupId?: string | null) {
  if (!groupId) {
    return null;
  }

  const group = await prisma.group.findUnique({
    where: {
      id: groupId
    },
    select: {
      id: true
    }
  });

  if (!group) {
    throw new AppError(StatusCodes.NOT_FOUND, "Учебная группа не найдена");
  }

  return group.id;
}

async function assertEmailIsUnique(email: string, excludeUserId?: string) {
  const duplicate = await prisma.user.findFirst({
    where: {
      email,
      ...(excludeUserId
        ? {
            id: {
              not: excludeUserId
            }
          }
        : {})
    },
    select: {
      id: true
    }
  });

  if (duplicate) {
    throw new AppError(StatusCodes.CONFLICT, "Пользователь с таким email уже существует");
  }
}

async function assertAdminFloor(
  targetUsers: Array<{ id: string; role: Role; isArchived: boolean }>,
  nextState: {
    action: "ARCHIVE" | "DELETE" | "SET_ROLE" | "RESTORE";
    role?: Role;
  }
) {
  const activeAdminsInScope = targetUsers.filter((user) => user.role === Role.ADMIN && !user.isArchived);

  if (!activeAdminsInScope.length && nextState.action !== "RESTORE") {
    return;
  }

  const outsideAdmins = await prisma.user.count({
    where: {
      role: Role.ADMIN,
      isArchived: false,
      id: {
        notIn: targetUsers.map((user) => user.id)
      }
    }
  });

  const targetAdminsAfter = targetUsers.filter((user) => {
    if (user.role !== Role.ADMIN) {
      return nextState.action === "SET_ROLE" && nextState.role === Role.ADMIN;
    }

    if (nextState.action === "RESTORE") {
      return true;
    }

    if (nextState.action === "DELETE" || nextState.action === "ARCHIVE") {
      return false;
    }

    if (nextState.action === "SET_ROLE") {
      return nextState.role === Role.ADMIN;
    }

    return !user.isArchived;
  }).length;

  if (outsideAdmins + targetAdminsAfter <= 0) {
    throw new AppError(StatusCodes.CONFLICT, "В системе должен остаться хотя бы один активный администратор");
  }
}

async function sanitizeAdminPayload(data: AdminUserInput) {
  const groupId =
    data.role === Role.STUDENT ? await ensureStudentGroupExists(data.groupId ?? null) : null;

  return {
    fullName: data.fullName,
    email: data.email,
    passwordHash: data.password ? await hashPassword(data.password) : undefined,
    telegramHandle: data.telegramHandle ?? null,
    role: data.role,
    groupId
  };
}

function parseCsvRow(line: string, separator: string) {
  const result: string[] = [];
  let current = "";
  let insideQuotes = false;

  for (let index = 0; index < line.length; index += 1) {
    const character = line[index];
    const nextCharacter = line[index + 1];

    if (character === "\"") {
      if (insideQuotes && nextCharacter === "\"") {
        current += "\"";
        index += 1;
      } else {
        insideQuotes = !insideQuotes;
      }
      continue;
    }

    if (character === separator && !insideQuotes) {
      result.push(current.trim());
      current = "";
      continue;
    }

    current += character;
  }

  result.push(current.trim());
  return result;
}

function detectSeparator(headerLine: string) {
  const candidates = [",", ";", "\t"];
  return (
    candidates.sort(
      (left, right) => headerLine.split(right).length - headerLine.split(left).length
    )[0] ?? ","
  );
}

function normalizeImportHeader(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "")
    .replace(/_/g, "");
}

function parseRole(value: string) {
  const normalized = value.trim().toLowerCase();

  if (["student", "студент"].includes(normalized)) {
    return Role.STUDENT;
  }

  if (["teacher", "преподаватель"].includes(normalized)) {
    return Role.TEACHER;
  }

  if (["admin", "администратор"].includes(normalized)) {
    return Role.ADMIN;
  }

  return null;
}

async function ensureGroupByName(name?: string) {
  if (!name?.trim()) {
    return null;
  }

  const normalizedName = name.trim();
  const existing = await prisma.group.findUnique({
    where: {
      name: normalizedName
    },
    select: {
      id: true
    }
  });

  if (existing) {
    return existing.id;
  }

  const created = await prisma.group.create({
    data: {
      name: normalizedName
    },
    select: {
      id: true
    }
  });

  return created.id;
}

export async function getAdminOverview() {
  const [users, reports, tasks, groups, subjects, notifications, archivedUsers] = await Promise.all([
    prisma.user.count({
      where: {
        isArchived: false
      }
    }),
    prisma.report.count(),
    prisma.task.count(),
    prisma.group.count(),
    prisma.subject.count(),
    prisma.notification.count({
      where: { isRead: false }
    }),
    prisma.user.count({
      where: {
        isArchived: true
      }
    })
  ]);

  const reportsByStatus = await prisma.report.groupBy({
    by: ["status"],
    _count: {
      _all: true
    }
  });

  return {
    users,
    reports,
    tasks,
    groups,
    subjects,
    archivedUsers,
    unreadNotifications: notifications,
    reportsByStatus
  };
}

export async function createAdminUser(data: AdminUserInput) {
  await assertEmailIsUnique(data.email);
  const payload = await sanitizeAdminPayload(data);

  return prisma.user.create({
    data: {
      fullName: payload.fullName,
      email: payload.email,
      passwordHash: payload.passwordHash ?? (await hashPassword("Password123!")),
      telegramHandle: payload.telegramHandle,
      role: payload.role,
      groupId: payload.groupId
    },
    select: adminUserSelect
  });
}

export async function updateAdminUser(id: string, data: AdminUserInput) {
  const existingUser = await prisma.user.findUnique({
    where: {
      id
    },
    select: {
      id: true,
      role: true,
      isArchived: true
    }
  });

  if (!existingUser) {
    throw new AppError(StatusCodes.NOT_FOUND, "Пользователь не найден");
  }

  await assertEmailIsUnique(data.email, id);

  if (existingUser.role === Role.ADMIN && existingUser.role !== data.role && !existingUser.isArchived) {
    await assertAdminFloor(
      [
        {
          id: existingUser.id,
          role: existingUser.role,
          isArchived: existingUser.isArchived
        }
      ],
      {
        action: "SET_ROLE",
        role: data.role
      }
    );
  }

  const payload = await sanitizeAdminPayload(data);

  return prisma.user.update({
    where: { id },
    data: {
      fullName: payload.fullName,
      email: payload.email,
      telegramHandle: payload.telegramHandle,
      role: payload.role,
      groupId: payload.groupId,
      ...(payload.passwordHash ? { passwordHash: payload.passwordHash } : {})
    },
    select: adminUserSelect
  });
}

export async function bulkUpdateAdminUsers(
  input: {
    ids: string[];
    action: "ARCHIVE" | "RESTORE" | "SET_ROLE" | "ASSIGN_GROUP" | "CLEAR_GROUP";
    role?: Role;
    groupId?: string | null;
  },
  currentUserId?: string
) {
  if (currentUserId && input.ids.includes(currentUserId) && ["ARCHIVE", "SET_ROLE"].includes(input.action)) {
    throw new AppError(StatusCodes.CONFLICT, "Нельзя массово менять собственный доступ");
  }

  const targetUsers = await prisma.user.findMany({
    where: {
      id: {
        in: input.ids
      }
    },
    select: {
      id: true,
      role: true,
      isArchived: true
    }
  });

  if (targetUsers.length !== input.ids.length) {
    throw new AppError(StatusCodes.NOT_FOUND, "Часть выбранных пользователей не найдена");
  }

  if (input.action === "ARCHIVE") {
    await assertAdminFloor(targetUsers, { action: "ARCHIVE" });
    await prisma.user.updateMany({
      where: {
        id: {
          in: input.ids
        }
      },
      data: {
        isArchived: true,
        archivedAt: new Date()
      }
    });
  }

  if (input.action === "RESTORE") {
    await prisma.user.updateMany({
      where: {
        id: {
          in: input.ids
        }
      },
      data: {
        isArchived: false,
        archivedAt: null
      }
    });
  }

  if (input.action === "SET_ROLE") {
    const nextRole = input.role!;

    if (targetUsers.some((user) => user.role === Role.ADMIN && !user.isArchived && nextRole !== Role.ADMIN)) {
      await assertAdminFloor(targetUsers, { action: "SET_ROLE", role: nextRole });
    }

    const nextGroupId = nextRole === Role.STUDENT ? await ensureStudentGroupExists(input.groupId ?? null) : null;
    await prisma.user.updateMany({
      where: {
        id: {
          in: input.ids
        }
      },
      data: {
        role: nextRole,
        groupId: nextGroupId
      }
    });
  }

  if (input.action === "ASSIGN_GROUP") {
    const groupId = await ensureStudentGroupExists(input.groupId ?? null);
    const hasNonStudents = targetUsers.some((user) => user.role !== Role.STUDENT);

    if (hasNonStudents) {
      throw new AppError(StatusCodes.CONFLICT, "Группу можно назначать только студентам");
    }

    await prisma.user.updateMany({
      where: {
        id: {
          in: input.ids
        }
      },
      data: {
        groupId
      }
    });
  }

  if (input.action === "CLEAR_GROUP") {
    await prisma.user.updateMany({
      where: {
        id: {
          in: input.ids
        }
      },
      data: {
        groupId: null
      }
    });
  }

  const updatedUsers = await prisma.user.findMany({
    where: {
      id: {
        in: input.ids
      }
    },
    select: adminUserSelect
  });

  return {
    count: updatedUsers.length,
    updatedUsers
  };
}

export async function importAdminUsers(input: { csv: string; mode: "create" | "upsert" }) {
  const lines = input.csv
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    throw new AppError(StatusCodes.UNPROCESSABLE_ENTITY, "CSV должен содержать заголовок и хотя бы одну строку");
  }

  const headerLine = lines[0] ?? "";
  const separator = detectSeparator(headerLine);
  const headers = parseCsvRow(headerLine, separator).map(normalizeImportHeader);
  const summary = {
    created: 0,
    updated: 0,
    skipped: 0,
    errors: [] as string[]
  };

  for (const [index, line] of lines.slice(1).entries()) {
    const cells = parseCsvRow(line, separator);
    const row = Object.fromEntries(headers.map((header, cellIndex) => [header, cells[cellIndex] ?? ""]));

    const fullName = row.fullname || row["фио"] || row.name;
    const email = row.email;
    const role = parseRole(row.role || row["роль"] || "student");
    const groupName = row.group || row.groupname || row["группа"];
    const telegramHandle = row.telegram || row.telegramhandle || row["телеграм"];
    const password = row.password || row["пароль"];

    if (!fullName || !email || !role) {
      summary.errors.push(`Строка ${index + 2}: нужны fullName/email/role`);
      summary.skipped += 1;
      continue;
    }

    const groupId = role === Role.STUDENT ? await ensureGroupByName(groupName) : null;

    const payload = {
      fullName,
      email,
      role,
      telegramHandle: telegramHandle || null,
      groupId
    };

    const existing = await prisma.user.findUnique({
      where: {
        email
      },
      select: {
        id: true
      }
    });

    if (existing && input.mode === "create") {
      summary.skipped += 1;
      continue;
    }

    if (existing) {
      await prisma.user.update({
        where: {
          id: existing.id
        },
        data: {
          ...payload,
          isArchived: false,
          archivedAt: null,
          ...(password ? { passwordHash: await hashPassword(password) } : {})
        }
      });
      summary.updated += 1;
      continue;
    }

    await prisma.user.create({
      data: {
        ...payload,
        passwordHash: await hashPassword(password || "Password123!")
      }
    });
    summary.created += 1;
  }

  return {
    ...summary,
    totalRows: lines.length - 1
  };
}

export async function exportAdminUsers(query: AdminUserQuery) {
  const users = await prisma.user.findMany({
    where: buildAdminUsersWhere(query),
    select: adminUserSelect,
    orderBy: [
      {
        isArchived: "asc"
      },
      {
        createdAt: "desc"
      }
    ],
    take: 1000
  });

  const rows = [
    ["ФИО", "Email", "Роль", "Группа", "Статус", "Telegram", "Создан", "Архивирован"].join(";"),
    ...users.map((user) =>
      [
        user.fullName,
        user.email,
        user.role,
        user.group?.name ?? "",
        user.isArchived ? "Архивирован" : "Активен",
        user.telegramHandle ?? "",
        user.createdAt.toISOString(),
        user.archivedAt?.toISOString() ?? ""
      ]
        .map((cell) => `"${String(cell).replace(/"/g, "\"\"")}"`)
        .join(";")
    )
  ];

  return {
    filename: `users-export-${new Date().toISOString().slice(0, 10)}.csv`,
    count: users.length,
    content: rows.join("\n")
  };
}

export async function deleteAdminUser(id: string, currentUserId?: string) {
  const user = await prisma.user.findUnique({
    where: {
      id
    },
    select: {
      id: true,
      role: true,
      isArchived: true
    }
  });

  if (!user) {
    throw new AppError(StatusCodes.NOT_FOUND, "Пользователь не найден");
  }

  if (currentUserId && user.id === currentUserId) {
    throw new AppError(StatusCodes.CONFLICT, "Нельзя удалить собственную учетную запись");
  }

  if (user.role === Role.ADMIN && !user.isArchived) {
    await assertAdminFloor([user], { action: "DELETE" });
  }

  return prisma.user.delete({
    where: { id }
  });
}

export function listUpcomingDeadlines() {
  return prisma.task.findMany({
    include: {
      subject: {
        include: {
          teacher: {
            select: {
              id: true,
              fullName: true
            }
          }
        }
      }
    },
    orderBy: {
      deadline: "asc"
    },
    take: 10
  });
}
