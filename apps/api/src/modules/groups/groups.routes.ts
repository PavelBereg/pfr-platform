import { Router } from "express";
import { Role } from "@prisma/client";

import { requireAuth, requireRoles } from "../../common/middleware/auth.js";
import { validate } from "../../common/middleware/validate.js";
import { createGroup, deleteGroup, listGroups, updateGroup } from "./groups.service.js";
import { groupSchema } from "./groups.schemas.js";

export const groupsRouter = Router();

groupsRouter.get("/", async (_request, response, next) => {
  try {
    response.json(await listGroups());
  } catch (error) {
    next(error);
  }
});

groupsRouter.use(requireAuth);

groupsRouter.post("/", requireRoles(Role.ADMIN), validate(groupSchema), async (request, response, next) => {
  try {
    response.status(201).json(await createGroup(request.body));
  } catch (error) {
    next(error);
  }
});

groupsRouter.patch("/:id", requireRoles(Role.ADMIN), validate(groupSchema), async (request, response, next) => {
  try {
    response.json(await updateGroup(String(request.params.id), request.body));
  } catch (error) {
    next(error);
  }
});

groupsRouter.delete("/:id", requireRoles(Role.ADMIN), async (request, response, next) => {
  try {
    await deleteGroup(String(request.params.id));
    response.status(204).send();
  } catch (error) {
    next(error);
  }
});
