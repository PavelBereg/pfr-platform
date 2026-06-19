import type { NextFunction, Request, Response } from "express";
import type { ZodSchema } from "zod";

import { AppError } from "../errors/app-error.js";

type ValidationTarget = "body" | "query" | "params";

export function validate(schema: ZodSchema, target: ValidationTarget = "body") {
  return (request: Request, _response: Response, next: NextFunction) => {
    const result = schema.safeParse(request[target]);

    if (!result.success) {
      return next(
        new AppError(422, "Ошибка валидации", result.error.flatten().fieldErrors)
      );
    }

    request[target] = result.data;
    return next();
  };
}
