import { Router } from "express";
import { Role } from "@prisma/client";

import { requireAuth, requireRoles } from "../../common/middleware/auth.js";
import { validate } from "../../common/middleware/validate.js";
import {
  createTask,
  deleteTask,
  getTaskById,
  listTasks,
  updateTask
} from "./tasks.service.js";
import { taskQuerySchema, taskSchema } from "./tasks.schemas.js";

export const tasksRouter = Router();

tasksRouter.use(requireAuth);

tasksRouter.get("/", validate(taskQuerySchema, "query"), async (request, response, next) => {
  try {
    response.json(await listTasks(request.query, request.user!));
  } catch (error) {
    next(error);
  }
});

tasksRouter.get("/:id", async (request, response, next) => {
  try {
    response.json(await getTaskById(request.params.id, request.user!));
  } catch (error) {
    next(error);
  }
});

tasksRouter.post(
  "/",
  requireRoles(Role.ADMIN, Role.TEACHER),
  validate(taskSchema),
  async (request, response, next) => {
    try {
      response.status(201).json(await createTask(request.body, request.user!));
    } catch (error) {
      next(error);
    }
  }
);

tasksRouter.patch(
  "/:id",
  requireRoles(Role.ADMIN, Role.TEACHER),
  validate(taskSchema),
  async (request, response, next) => {
    try {
      response.json(await updateTask(String(request.params.id), request.body, request.user!));
    } catch (error) {
      next(error);
    }
  }
);

tasksRouter.delete("/:id", requireRoles(Role.ADMIN, Role.TEACHER), async (request, response, next) => {
  try {
    await deleteTask(String(request.params.id), request.user!);
    response.status(204).send();
  } catch (error) {
    next(error);
  }
});
