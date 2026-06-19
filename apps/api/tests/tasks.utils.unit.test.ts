import { describe, expect, it } from "vitest";

import { getDeadlineState } from "../src/modules/tasks/tasks.utils.js";

describe("tasks utils", () => {
  it("marks future deadlines as upcoming", () => {
    expect(
      getDeadlineState("2026-06-20T10:00:00.000Z", new Date("2026-06-10T10:00:00.000Z"))
    ).toBe("UPCOMING");
  });

  it("marks near deadlines as due soon", () => {
    expect(
      getDeadlineState("2026-06-11T10:00:00.000Z", new Date("2026-06-10T10:00:00.000Z"))
    ).toBe("DUE_SOON");
  });

  it("marks past deadlines as overdue", () => {
    expect(
      getDeadlineState("2026-06-08T10:00:00.000Z", new Date("2026-06-10T10:00:00.000Z"))
    ).toBe("OVERDUE");
  });
});
