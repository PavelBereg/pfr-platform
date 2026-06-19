import crypto from "node:crypto";
import { Role } from "@prisma/client";
import { StatusCodes } from "http-status-codes";

import { AppError } from "../../common/errors/app-error.js";
import { comparePassword, hashPassword } from "../../common/utils/password.js";
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken
} from "../../common/utils/tokens.js";
import { prisma } from "../../lib/prisma.js";

type RegisterInput = {
  fullName: string;
  email: string;
  password: string;
  groupId?: string;
};

type LoginInput = {
  email: string;
  password: string;
};

function hashToken(token: string) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function sanitizeUser(user: {
  id: string;
  fullName: string;
  email: string;
  role: Role;
  groupId: string | null;
  telegramHandle?: string | null;
  isArchived?: boolean;
}) {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    groupId: user.groupId,
    telegramHandle: user.telegramHandle ?? null,
    isArchived: user.isArchived ?? false
  };
}

export async function register(input: RegisterInput) {
  const existingUser = await prisma.user.findUnique({
    where: { email: input.email }
  });

  if (existingUser) {
    throw new AppError(StatusCodes.CONFLICT, "Пользователь с таким email уже существует");
  }

  if (input.groupId) {
    const group = await prisma.group.findUnique({ where: { id: input.groupId } });

    if (!group) {
      throw new AppError(StatusCodes.NOT_FOUND, "Группа не найдена");
    }
  }

  const user = await prisma.user.create({
    data: {
      fullName: input.fullName,
      email: input.email,
      passwordHash: await hashPassword(input.password),
      role: Role.STUDENT,
      groupId: input.groupId
    }
  });

  return createSession(user);
}

export async function login(input: LoginInput) {
  const user = await prisma.user.findUnique({
    where: { email: input.email }
  });

  if (!user || user.isArchived) {
    throw new AppError(StatusCodes.UNAUTHORIZED, "Неверный email или пароль");
  }

  const isValid = await comparePassword(input.password, user.passwordHash);

  if (!isValid) {
    throw new AppError(StatusCodes.UNAUTHORIZED, "Неверный email или пароль");
  }

  return createSession(user);
}

export async function refreshSession(refreshToken: string) {
  if (!refreshToken) {
    throw new AppError(StatusCodes.UNAUTHORIZED, "Refresh token не найден");
  }

  const payload = verifyRefreshToken(refreshToken);
  const userId = payload.sub;

  if (!userId) {
    throw new AppError(StatusCodes.UNAUTHORIZED, "Некорректный refresh token");
  }

  const existingToken = await prisma.refreshToken.findFirst({
    where: {
      userId,
      tokenHash: hashToken(refreshToken),
      expiresAt: {
        gt: new Date()
      }
    },
    include: {
      user: true
    }
  });

  if (!existingToken) {
    throw new AppError(StatusCodes.UNAUTHORIZED, "Refresh token не найден");
  }

  if (existingToken.user.isArchived) {
    await prisma.refreshToken.deleteMany({
      where: {
        userId
      }
    });
    throw new AppError(StatusCodes.FORBIDDEN, "Учетная запись архивирована");
  }

  await prisma.refreshToken.deleteMany({
    where: { id: existingToken.id }
  });

  return createSession(existingToken.user);
}

export async function logout(refreshToken?: string) {
  if (!refreshToken) {
    return;
  }

  await prisma.refreshToken.deleteMany({
    where: { tokenHash: hashToken(refreshToken) }
  });
}

export async function getCurrentUser(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      fullName: true,
      email: true,
      role: true,
      groupId: true,
      isArchived: true,
      telegramHandle: true,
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

  if (user.isArchived) {
    throw new AppError(StatusCodes.FORBIDDEN, "Учетная запись архивирована");
  }

  return user;
}

async function createSession(user: {
  id: string;
  fullName: string;
  email: string;
  role: Role;
  groupId: string | null;
  telegramHandle?: string | null;
}) {
  const accessToken = signAccessToken({
    id: user.id,
    email: user.email,
    role: user.role
  });
  const refreshToken = signRefreshToken({ id: user.id });

  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash: hashToken(refreshToken),
      expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 7)
    }
  });

  return {
    accessToken,
    refreshToken,
    user: sanitizeUser(user)
  };
}
