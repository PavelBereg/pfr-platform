import { beforeEach, describe, expect, it, vi } from "vitest";

const userFindUnique = vi.fn();
const userFindFirst = vi.fn();
const userFindMany = vi.fn();
const userCount = vi.fn();
const userCreate = vi.fn();
const userUpdate = vi.fn();
const userUpdateMany = vi.fn();
const userDelete = vi.fn();
const groupFindUnique = vi.fn();
const groupCreate = vi.fn();
const hashPassword = vi.fn(async (value: string) => `hashed:${value}`);

vi.mock("../src/lib/prisma.js", () => ({
  prisma: {
    user: {
      findUnique: userFindUnique,
      findFirst: userFindFirst,
      findMany: userFindMany,
      count: userCount,
      create: userCreate,
      update: userUpdate,
      updateMany: userUpdateMany,
      delete: userDelete
    },
    group: {
      findUnique: groupFindUnique,
      create: groupCreate
    },
    notification: {
      count: vi.fn()
    },
    report: {
      count: vi.fn(),
      groupBy: vi.fn()
    },
    task: {
      count: vi.fn(),
      findMany: vi.fn()
    },
    subject: {
      count: vi.fn()
    }
  }
}));

vi.mock("../src/common/utils/password.js", () => ({
  hashPassword
}));

const {
  bulkUpdateAdminUsers,
  createAdminUser,
  deleteAdminUser,
  importAdminUsers,
  updateAdminUser
} = await import("../src/modules/admin/admin.service.js");

describe("admin service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects duplicate email on create", async () => {
    userFindFirst.mockResolvedValue({ id: "existing" });

    await expect(
      createAdminUser({
        fullName: "Test User",
        email: "test@example.com",
        role: "STUDENT",
        groupId: null
      })
    ).rejects.toThrow("Пользователь с таким email уже существует");
  });

  it("rejects removing role from last active admin", async () => {
    userFindUnique.mockResolvedValue({ id: "admin-1", role: "ADMIN", isArchived: false });
    userFindFirst.mockResolvedValue(null);
    userCount.mockResolvedValue(0);

    await expect(
      updateAdminUser("admin-1", {
        fullName: "Admin",
        email: "admin@example.com",
        role: "TEACHER",
        groupId: null
      })
    ).rejects.toThrow("В системе должен остаться хотя бы один активный администратор");
  });

  it("rejects deleting own account", async () => {
    userFindUnique.mockResolvedValue({ id: "admin-1", role: "ADMIN", isArchived: false });

    await expect(deleteAdminUser("admin-1", "admin-1")).rejects.toThrow(
      "Нельзя удалить собственную учетную запись"
    );
  });

  it("hashes password and creates selected user payload", async () => {
    userFindFirst.mockResolvedValue(null);
    groupFindUnique.mockResolvedValue({ id: "group-1" });
    userCreate.mockResolvedValue({ id: "user-1" });

    await createAdminUser({
      fullName: "Student",
      email: "student@example.com",
      password: "Password123!",
      role: "STUDENT",
      groupId: "group-1"
    });

    expect(hashPassword).toHaveBeenCalledWith("Password123!");
    expect(userCreate).toHaveBeenCalled();
  });

  it("archives selected users in bulk", async () => {
    userFindMany
      .mockResolvedValueOnce([{ id: "user-1", role: "STUDENT", isArchived: false }])
      .mockResolvedValueOnce([{ id: "user-1", role: "STUDENT", isArchived: true }]);
    userUpdateMany.mockResolvedValue({ count: 1 });

    const result = await bulkUpdateAdminUsers({
      ids: ["user-1"],
      action: "ARCHIVE"
    });

    expect(userUpdateMany).toHaveBeenCalled();
    expect(result.count).toBe(1);
  });

  it("imports csv rows and creates missing groups", async () => {
    userFindUnique.mockResolvedValue(null);
    groupFindUnique.mockResolvedValue(null);
    groupCreate.mockResolvedValue({ id: "group-77" });
    userCreate.mockResolvedValue({ id: "user-77" });

    const result = await importAdminUsers({
      csv: "fullName;email;role;group\nИван Иванов;ivanov@example.com;student;ИС-77",
      mode: "create"
    });

    expect(groupCreate).toHaveBeenCalled();
    expect(userCreate).toHaveBeenCalled();
    expect(result.created).toBe(1);
  });
});
