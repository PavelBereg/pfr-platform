import type { NextFunction, Request, Response } from "express";
import { Prisma } from "@prisma/client";
import { StatusCodes } from "http-status-codes";

import { AppError } from "../errors/app-error.js";

export function errorHandler(
  error: Error,
  _request: Request,
  response: Response,
  _next: NextFunction
) {
  if (error instanceof AppError) {
    return response.status(error.statusCode).json({
      message: error.message,
      details: error.details ?? null
    });
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      return response.status(StatusCodes.CONFLICT).json({
        message: "Запись с такими уникальными данными уже существует",
        details: error.meta ?? null
      });
    }

    if (error.code === "P2003") {
      return response.status(StatusCodes.CONFLICT).json({
        message: "Операция нарушает связанные данные",
        details: error.meta ?? null
      });
    }

    if (error.code === "P2025") {
      return response.status(StatusCodes.NOT_FOUND).json({
        message: "Запись не найдена",
        details: error.meta ?? null
      });
    }
  }

  console.error(error);

  return response.status(StatusCodes.INTERNAL_SERVER_ERROR).json({
    message: "Внутренняя ошибка сервера"
  });
}
