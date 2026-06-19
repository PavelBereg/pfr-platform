import { describe, expect, it } from "vitest";

import { buildMeta, parsePagination } from "../src/common/utils/pagination.js";

describe("pagination utils", () => {
  it("normalizes out-of-range values", () => {
    expect(parsePagination({ page: 0, limit: 200 })).toEqual({
      page: 1,
      limit: 50,
      skip: 0
    });
  });

  it("builds metadata block", () => {
    expect(buildMeta(24, 2, 10)).toEqual({
      page: 2,
      limit: 10,
      total: 24,
      totalPages: 3
    });
  });
});
