import { Router } from "express";
import { Role } from "@prisma/client";

import { requireAuth, requireRoles } from "../../common/middleware/auth.js";
import { validate } from "../../common/middleware/validate.js";
import {
  createSubject,
  deleteSubject,
  listSubjects,
  updateSubject
} from "./subjects.service.js";
import { subjectSchema } from "./subjects.schemas.js";

export const subjectsRouter = Router();

subjectsRouter.use(requireAuth);

subjectsRouter.get("/", async (_request, response, next) => {
  try {
    response.json(await listSubjects());
  } catch (error) {
    next(error);
  }
});

subjectsRouter.post(
  "/",
  requireRoles(Role.ADMIN),
  validate(subjectSchema),
  async (request, response, next) => {
    try {
      response.status(201).json(await createSubject(request.body));
    } catch (error) {
      next(error);
    }
  }
);

subjectsRouter.patch(
  "/:id",
  requireRoles(Role.ADMIN),
  validate(subjectSchema),
  async (request, response, next) => {
    try {
      response.json(await updateSubject(String(request.params.id), request.body));
    } catch (error) {
      next(error);
    }
  }
);

subjectsRouter.delete("/:id", requireRoles(Role.ADMIN), async (request, response, next) => {
  try {
    await deleteSubject(String(request.params.id));
    response.status(204).send();
  } catch (error) {
    next(error);
  }
});
