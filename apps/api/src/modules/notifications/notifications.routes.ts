import { Router } from "express";

import { requireAuth } from "../../common/middleware/auth.js";
import { validate } from "../../common/middleware/validate.js";
import {
  getNotificationChannels,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead
} from "./notifications.service.js";
import { notificationQuerySchema } from "./notifications.schemas.js";

export const notificationsRouter = Router();

notificationsRouter.use(requireAuth);

notificationsRouter.get("/", validate(notificationQuerySchema, "query"), async (request, response, next) => {
  try {
    response.json(await listNotifications(request.user!.id, request.query));
  } catch (error) {
    next(error);
  }
});

notificationsRouter.get("/channels", async (request, response, next) => {
  try {
    response.json(await getNotificationChannels(request.user!.id));
  } catch (error) {
    next(error);
  }
});

notificationsRouter.patch("/:id/read", async (request, response, next) => {
  try {
    response.json(await markNotificationRead(request.params.id, request.user!.id));
  } catch (error) {
    next(error);
  }
});

notificationsRouter.patch("/read-all", async (request, response, next) => {
  try {
    response.json(await markAllNotificationsRead(request.user!.id));
  } catch (error) {
    next(error);
  }
});
