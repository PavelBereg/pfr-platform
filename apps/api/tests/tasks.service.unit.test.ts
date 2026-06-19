import { beforeEach, describe, expect, it, vi } from "vitest";

const subjectFindUnique = vi.fn();
const taskFindUnique = vi.fn();
const taskDelete = vi.fn();

vi.mock("../src/lib/prisma.js", () => ({
  prisma: {
    subject: {
      findUnique: subjectFindUnique
    },
    task: {
      findUnique: taskFindUnique,
      delete: taskDelete
    }
  }
}));

const { createTask, deleteTask } = await import("../src/modules/tasks/tasks.service.js");

describe("tasks service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("forbids teacher from creating deadline in another teacher subject", async () => {
    subjectFindUnique.mockResolvedValue({
      id: "subject-1",
      teacherId: "teacher-owner"
    });

    await expect(
      createTask(
        {
          title: "Новая задача",
          description: "Описание новой задачи для проверки доступа",
          requirements: "Требования",
          subjectId: "subject-1",
          deadline: "2026-07-01T10:00:00.000Z",
          attachments: []
        },
        {
          id: "teacher-2",
          role: "TEACHER"
        }
      )
    ).rejects.toThrow("Преподаватель не может менять чужие дедлайны");
  });

  it("rejects deleting deadline with submitted reports", async () => {
    taskFindUnique.mockResolvedValue({
      id: "task-1",
      subject: {
        teacherId: "teacher-1"
      },
      _count: {
        reports: 1
      }
    });

    await expect(
      deleteTask("task-1", {
        id: "admin-1",
        role: "ADMIN"
      })
    ).rejects.toThrow("Нельзя удалить дедлайн, пока по нему уже есть отправленные отчеты");
  });

  it("deletes deadline without reports for admin", async () => {
    taskFindUnique.mockResolvedValue({
      id: "task-1",
      subject: {
        teacherId: "teacher-1"
      },
      _count: {
        reports: 0
      }
    });
    taskDelete.mockResolvedValue({ id: "task-1" });

    await deleteTask("task-1", {
      id: "admin-1",
      role: "ADMIN"
    });

    expect(taskDelete).toHaveBeenCalledWith({
      where: { id: "task-1" }
    });
  });
});
