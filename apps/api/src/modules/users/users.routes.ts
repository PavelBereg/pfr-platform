import { Router } from "express";
import { Role } from "@prisma/client";

import { requireAuth, requireRoles } from "../../common/middleware/auth.js";
import { validate } from "../../common/middleware/validate.js";
import { getUserProfile, listUsers, updateProfile } from "./users.service.js";
import { updateProfileSchema, userQuerySchema } from "./users.schemas.js";

export const usersRouter = Router();

usersRouter.use(requireAuth);

usersRouter.get("/me", async (request, response, next) => {
  try {
    response.json(await getUserProfile(request.user!.id));
  } catch (error) {
    next(error);
  }
});

usersRouter.patch("/me", validate(updateProfileSchema), async (request, response, next) => {
  try {
    response.json(await updateProfile(request.user!.id, request.body));
  } catch (error) {
    next(error);
  }
});

usersRouter.get(
  "/",
  requireRoles(Role.ADMIN, Role.TEACHER),
  validate(userQuerySchema, "query"),
  async (request, response, next) => {
    try {
      response.json(await listUsers(request.query));
    } catch (error) {
      next(error);
    }
  }
);
