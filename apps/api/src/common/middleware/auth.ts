import type { NextFunction, Request, Response } from "express";
import { Role } from "@prisma/client";
import { StatusCodes } from "http-status-codes";
import jwt from "jsonwebtoken";

import { env } from "../../config/env.js";
import { AppError } from "../errors/app-error.js";

type AccessPayload = {
  sub: string;
  email: string;
  role: Role;
};

export function verifyAccessToken(token: string) {
  const payload = jwt.verify(token, env.JWT_ACCESS_SECRET) as AccessPayload;

  return {
    id: payload.sub,
    email: payload.email,
    role: payload.role
  };
}

export function requireAuth(request: Request, _response: Response, next: NextFunction) {
  const authHeader = request.headers.authorization;
  const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;

  if (!token) {
    return next(new AppError(StatusCodes.UNAUTHORIZED, "Требуется авторизация"));
  }

  try {
    request.user = verifyAccessToken(token);
    return next();
  } catch {
    return next(new AppError(StatusCodes.UNAUTHORIZED, "Сессия истекла"));
  }
}

export function requireRoles(...roles: Role[]) {
  return (request: Request, _response: Response, next: NextFunction) => {
    if (!request.user) {
      return next(new AppError(StatusCodes.UNAUTHORIZED, "Требуется авторизация"));
    }

    if (!roles.includes(request.user.role)) {
      return next(new AppError(StatusCodes.FORBIDDEN, "Недостаточно прав доступа"));
    }

    return next();
  };
}
