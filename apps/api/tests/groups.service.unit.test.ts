import { beforeEach, describe, expect, it, vi } from "vitest";

const groupFindUnique = vi.fn();
const groupDelete = vi.fn();

vi.mock("../src/lib/prisma.js", () => ({
  prisma: {
    group: {
      findUnique: groupFindUnique,
      delete: groupDelete
    }
  }
}));

const { deleteGroup } = await import("../src/modules/groups/groups.service.js");

describe("groups service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects deleting group with assigned students", async () => {
    groupFindUnique.mockResolvedValue({
      id: "group-1",
      _count: {
        users: 2
      }
    });

    await expect(deleteGroup("group-1")).rejects.toThrow(
      "Нельзя удалить группу, пока в ней есть закрепленные пользователи"
    );
  });

  it("deletes empty group", async () => {
    groupFindUnique.mockResolvedValue({
      id: "group-1",
      _count: {
        users: 0
      }
    });
    groupDelete.mockResolvedValue({ id: "group-1" });

    await deleteGroup("group-1");

    expect(groupDelete).toHaveBeenCalledWith({
      where: { id: "group-1" }
    });
  });
});
