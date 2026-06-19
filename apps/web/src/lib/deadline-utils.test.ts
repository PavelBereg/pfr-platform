import { describe, expect, it } from "vitest";

import { getDeadlineMeta } from "./deadline-utils";

describe("deadline utils", () => {
  it("returns overdue meta for past deadlines", () => {
    const result = getDeadlineMeta("2026-06-01T10:00:00.000Z", new Date("2026-06-10T10:00:00.000Z"));

    expect(result.state).toBe("OVERDUE");
    expect(result.label).toBe("Срок истек");
  });

  it("returns due soon meta for close deadlines", () => {
    const result = getDeadlineMeta("2026-06-11T10:00:00.000Z", new Date("2026-06-10T10:00:00.000Z"));

    expect(result.state).toBe("DUE_SOON");
  });
});
