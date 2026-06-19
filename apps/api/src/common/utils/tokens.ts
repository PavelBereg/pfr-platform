import { Role } from "@prisma/client";
import jwt from "jsonwebtoken";

import { env } from "../../config/env.js";

export function signAccessToken(payload: { id: string; email: string; role: Role }) {
  return jwt.sign(
    {
      email: payload.email,
      role: payload.role
    },
    env.JWT_ACCESS_SECRET,
    {
      subject: payload.id,
      expiresIn: env.JWT_ACCESS_EXPIRES_IN as jwt.SignOptions["expiresIn"]
    }
  );
}

export function signRefreshToken(payload: { id: string }) {
  return jwt.sign({}, env.JWT_REFRESH_SECRET, {
    subject: payload.id,
    expiresIn: env.JWT_REFRESH_EXPIRES_IN as jwt.SignOptions["expiresIn"]
  });
}

export function verifyRefreshToken(token: string) {
  return jwt.verify(token, env.JWT_REFRESH_SECRET) as jwt.JwtPayload;
}
