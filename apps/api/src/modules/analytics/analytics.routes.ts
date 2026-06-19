import { Router } from "express";

import { requireAuth } from "../../common/middleware/auth.js";
import { getAnalytics } from "./analytics.service.js";

export const analyticsRouter = Router();

analyticsRouter.use(requireAuth);

analyticsRouter.get("/overview", async (request, response, next) => {
  try {
    response.json(await getAnalytics(request.user!));
  } catch (error) {
    next(error);
  }
});
