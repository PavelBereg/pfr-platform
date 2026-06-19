import { Router } from "express";

import { requireAuth } from "../../common/middleware/auth.js";
import { validate } from "../../common/middleware/validate.js";
import { commentSchema } from "./comments.schemas.js";
import { createComment, listComments } from "./comments.service.js";

export const commentsRouter = Router();

commentsRouter.use(requireAuth);

commentsRouter.get("/:reportId", async (request, response, next) => {
  try {
    response.json(await listComments(request.params.reportId, request.user!));
  } catch (error) {
    next(error);
  }
});

commentsRouter.post("/", validate(commentSchema), async (request, response, next) => {
  try {
    response.status(201).json(await createComment(request.body, request.user!));
  } catch (error) {
    next(error);
  }
});
