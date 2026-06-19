import { beforeEach, describe, expect, it, vi } from "vitest";

const userFindUnique = vi.fn();
const subjectFindUnique = vi.fn();
const subjectDelete = vi.fn();

vi.mock("../src/lib/prisma.js", () => ({
  prisma: {
    user: {
      findUnique: userFindUnique
    },
    subject: {
      findUnique: subjectFindUnique,
      delete: subjectDelete
    }
  }
}));

const { createSubject, deleteSubject } = await import("../src/modules/subjects/subjects.service.js");

describe("subjects service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects subject creation when teacher does not exist", async () => {
    userFindUnique.mockResolvedValue(null);

    await expect(
      createSubject({
        name: "Новая дисциплина",
        description: "Описание дисциплины",
        teacherId: "teacher-1"
      })
    ).rejects.toThrow("Преподаватель не найден");
  });

  it("rejects deleting subject with deadlines", async () => {
    subjectFindUnique.mockResolvedValue({
      id: "subject-1",
      _count: {
        tasks: 3
      }
    });

    await expect(deleteSubject("subject-1")).rejects.toThrow(
      "Нельзя удалить дисциплину, пока к ней привязаны дедлайны и задания"
    );
  });

  it("deletes subject without deadlines", async () => {
    subjectFindUnique.mockResolvedValue({
      id: "subject-1",
      _count: {
        tasks: 0
      }
    });
    subjectDelete.mockResolvedValue({ id: "subject-1" });

    await deleteSubject("subject-1");

    expect(subjectDelete).toHaveBeenCalledWith({
      where: { id: "subject-1" }
    });
  });
});
