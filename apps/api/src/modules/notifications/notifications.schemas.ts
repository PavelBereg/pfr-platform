import { NotificationType } from "@prisma/client";
import { z } from "zod";

export const notificationQuerySchema = z.object({
  type: z.nativeEnum(NotificationType).optional(),
  unreadOnly: z.coerce.boolean().optional()
});
