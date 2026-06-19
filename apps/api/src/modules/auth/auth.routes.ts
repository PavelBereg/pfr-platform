import { Router } from "express";

import { requireAuth } from "../../common/middleware/auth.js";
import { validate } from "../../common/middleware/validate.js";
import { getCurrentUser, login, logout, refreshSession, register } from "./auth.service.js";
import { loginSchema, registerSchema } from "./auth.schemas.js";

export const authRouter = Router();

function setRefreshCookie(refreshToken: string) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: false,
    maxAge: 1000 * 60 * 60 * 24 * 7
  };
}

authRouter.post("/register", validate(registerSchema), async (request, response, next) => {
  try {
    const session = await register(request.body);
    response.cookie("refreshToken", session.refreshToken, setRefreshCookie(session.refreshToken));
    response.status(201).json({
      accessToken: session.accessToken,
      user: session.user
    });
  } catch (error) {
    next(error);
  }
});

authRouter.post("/login", validate(loginSchema), async (request, response, next) => {
  try {
    const session = await login(request.body);
    response.cookie("refreshToken", session.refreshToken, setRefreshCookie(session.refreshToken));
    response.json({
      accessToken: session.accessToken,
      user: session.user
    });
  } catch (error) {
    next(error);
  }
});

authRouter.post("/refresh", async (request, response, next) => {
  try {
    const token = request.cookies.refreshToken as string | undefined;
    const session = await refreshSession(token ?? "");
    response.cookie("refreshToken", session.refreshToken, setRefreshCookie(session.refreshToken));
    response.json({
      accessToken: session.accessToken,
      user: session.user
    });
  } catch (error) {
    next(error);
  }
});

authRouter.post("/logout", async (request, response, next) => {
  try {
    await logout(request.cookies.refreshToken as string | undefined);
    response.clearCookie("refreshToken");
    response.status(204).send();
  } catch (error) {
    next(error);
  }
});

authRouter.get("/me", requireAuth, async (request, response, next) => {
  try {
    const user = await getCurrentUser(request.user!.id);
    response.json(user);
  } catch (error) {
    next(error);
  }
});
