import { Router } from "express";
import { Role } from "@prisma/client";

import { requireAuth, requireRoles } from "../../common/middleware/auth.js";
import { validate } from "../../common/middleware/validate.js";
import {
  bulkUpdateAdminUsers,
  createAdminUser,
  deleteAdminUser,
  exportAdminUsers,
  getAdminOverview,
  importAdminUsers,
  listUpcomingDeadlines,
  updateAdminUser
} from "./admin.service.js";
import { adminUserBulkSchema, adminUserImportSchema, adminUserSchema } from "./admin.schemas.js";

export const adminRouter = Router();

adminRouter.use(requireAuth, requireRoles(Role.ADMIN));

adminRouter.get("/overview", async (_request, response, next) => {
  try {
    response.json(await getAdminOverview());
  } catch (error) {
    next(error);
  }
});

adminRouter.get("/deadlines", async (_request, response, next) => {
  try {
    response.json(await listUpcomingDeadlines());
  } catch (error) {
    next(error);
  }
});

adminRouter.post("/users", validate(adminUserSchema), async (request, response, next) => {
  try {
    response.status(201).json(await createAdminUser(request.body));
  } catch (error) {
    next(error);
  }
});

adminRouter.patch("/users/:id", validate(adminUserSchema), async (request, response, next) => {
  try {
    response.json(await updateAdminUser(String(request.params.id), request.body));
  } catch (error) {
    next(error);
  }
});

adminRouter.post("/users/bulk", validate(adminUserBulkSchema), async (request, response, next) => {
  try {
    response.json(await bulkUpdateAdminUsers(request.body, request.user!.id));
  } catch (error) {
    next(error);
  }
});

adminRouter.post("/users/import", validate(adminUserImportSchema), async (request, response, next) => {
  try {
    response.json(await importAdminUsers(request.body));
  } catch (error) {
    next(error);
  }
});

adminRouter.get("/users/export", async (request, response, next) => {
  try {
    response.json(await exportAdminUsers(request.query));
  } catch (error) {
    next(error);
  }
});

adminRouter.delete("/users/:id", async (request, response, next) => {
  try {
    await deleteAdminUser(String(request.params.id), request.user!.id);
    response.status(204).send();
  } catch (error) {
    next(error);
  }
});
