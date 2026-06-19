import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";

process.env.NODE_ENV = "test";
process.env.DATABASE_URL ??= "postgresql://postgres:postgres@localhost:5432/dpo_reports";
process.env.JWT_ACCESS_SECRET ??= "test-access";
process.env.JWT_REFRESH_SECRET ??= "test-refresh";
process.env.JWT_ACCESS_EXPIRES_IN ??= "15m";
process.env.JWT_REFRESH_EXPIRES_IN ??= "7d";

const prismaQueryRaw = vi.fn();

vi.mock("../src/lib/prisma.js", () => ({
  prisma: {
    $queryRaw: prismaQueryRaw
  }
}));

const { createApp } = await import("../src/app.js");

describe("app integration", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    prismaQueryRaw.mockResolvedValue([{ "?column?": 1 }]);
  });

  it("returns health payload", async () => {
    const response = await request(createApp()).get("/api/health");

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      status: "ok",
      service: "dpo-report-api"
    });
  });

  it("returns readiness payload", async () => {
    const response = await request(createApp()).get("/api/ready");

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      status: "ready",
      database: "ok"
    });
  });

  it("validates login payload", async () => {
    const response = await request(createApp()).post("/api/auth/login").send({});

    expect(response.status).toBe(422);
    expect(response.body.message).toBe("Ошибка валидации");
  });

  it("returns consistent 404 payload for unknown api route", async () => {
    const response = await request(createApp()).get("/api/unknown");

    expect(response.status).toBe(404);
    expect(response.body.message).toBe("API route not found");
  });
});
