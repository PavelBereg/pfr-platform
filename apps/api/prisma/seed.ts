import fs from "node:fs";
import path from "node:path";
import bcrypt from "bcryptjs";
import {
  NotificationChannel,
  NotificationDeliveryStatus,
  NotificationType,
  PrismaClient,
  ReportStatus,
  Role
} from "@prisma/client";

const prisma = new PrismaClient();

function ensureDemoUploads() {
  const demoDir = path.resolve(process.cwd(), "uploads/demo");
  fs.mkdirSync(demoDir, { recursive: true });

  const pdfContent = `%PDF-1.4
1 0 obj
<< /Type /Catalog /Pages 2 0 R >>
endobj
2 0 obj
<< /Type /Pages /Count 1 /Kids [3 0 R] >>
endobj
3 0 obj
<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 144] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>
endobj
4 0 obj
<< /Length 76 >>
stream
BT
/F1 18 Tf
36 96 Td
(DPO Flow Demo Report) Tj
0 -28 Td
/F1 12 Tf
(Seed artifact for viewer and E2E checks.) Tj
ET
endstream
endobj
5 0 obj
<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>
endobj
xref
0 6
0000000000 65535 f 
0000000010 00000 n 
0000000063 00000 n 
0000000122 00000 n 
0000000248 00000 n 
0000000374 00000 n 
trailer
<< /Root 1 0 R /Size 6 >>
startxref
444
%%EOF`;

  const files = new Map<string, string>([
    ["report-practice.pdf", pdfContent],
    ["report-practice-v2.pdf", pdfContent],
    ["project-report.pdf", pdfContent],
    ["checklist-practice.pdf", pdfContent],
    ["lab-brief.pdf", pdfContent],
    ["project-brief.pdf", pdfContent],
    ["requirements.docx", "Demo DOCX placeholder for DPO Flow seed."],
    ["coursework-template.docx", "Demo coursework template placeholder."],
    ["coursework.docx", "Demo coursework document placeholder."],
    ["lab-peer.zip", "Demo ZIP placeholder for peer lab report."]
  ]);

  for (const [fileName, content] of files) {
    fs.writeFileSync(path.join(demoDir, fileName), content);
  }
}

async function main() {
  ensureDemoUploads();

  await prisma.reportInsight.deleteMany();
  await prisma.notificationDelivery.deleteMany();
  await prisma.reportVersion.deleteMany();
  await prisma.comment.deleteMany();
  await prisma.report.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.task.deleteMany();
  await prisma.subject.deleteMany();
  await prisma.refreshToken.deleteMany();
  await prisma.user.deleteMany();
  await prisma.group.deleteMany();

  const [groupIS21, groupPI31] = await Promise.all([
    prisma.group.create({ data: { name: "ИС-21" } }),
    prisma.group.create({ data: { name: "ПИ-31" } })
  ]);

  const passwordHash = await bcrypt.hash("Password123!", 10);

  const admin = await prisma.user.create({
    data: {
      fullName: "Администратор ДПО",
      email: "admin@dpo.local",
      passwordHash,
      telegramHandle: "@dpo_admin_demo",
      role: Role.ADMIN
    }
  });

  const teacher = await prisma.user.create({
    data: {
      fullName: "Петров Петр Петрович",
      email: "teacher@dpo.local",
      passwordHash,
      telegramHandle: "@petrov_teacher_demo",
      role: Role.TEACHER
    }
  });

  const student = await prisma.user.create({
    data: {
      fullName: "Иванов Иван Иванович",
      email: "student@dpo.local",
      passwordHash,
      telegramHandle: "@ivanov_student_demo",
      role: Role.STUDENT,
      groupId: groupIS21.id
    }
  });

  const studentTwo = await prisma.user.create({
    data: {
      fullName: "Сидорова Анна Дмитриевна",
      email: "student2@dpo.local",
      passwordHash,
      telegramHandle: "@sidorova_student_demo",
      role: Role.STUDENT,
      groupId: groupPI31.id
    }
  });

  const subject = await prisma.subject.create({
    data: {
      name: "Веб-разработка",
      description: "Практический курс по созданию веб-приложений.",
      teacherId: teacher.id
    }
  });

  const taskPractice = await prisma.task.create({
    data: {
      title: "Отчет по практике",
      description: "Подготовьте отчет по итогам практики с описанием этапов и результатов.",
      requirements: "PDF/DOCX, титульный лист, содержание, список литературы.",
      subjectId: subject.id,
      deadline: new Date(Date.now() + 1000 * 60 * 60 * 24 * 5),
      attachments: [
        "checklist-practice.pdf",
        "requirements.docx"
      ]
    }
  });

  const taskCoursework = await prisma.task.create({
    data: {
      title: "Курсовая работа",
      description: "Подготовьте итоговую курсовую работу по дисциплине.",
      requirements: "Структура по ГОСТ, содержание, выводы, список литературы.",
      subjectId: subject.id,
      deadline: new Date(Date.now() + 1000 * 60 * 60 * 24 * 10),
      attachments: [
        "coursework-template.docx"
      ]
    }
  });

  const taskLab = await prisma.task.create({
    data: {
      title: "Лабораторная работа №5",
      description: "Реализуйте модуль авторизации и подготовьте технический отчет.",
      requirements: "Скриншоты интерфейса, описание сценариев, краткие выводы.",
      subjectId: subject.id,
      deadline: new Date(Date.now() + 1000 * 60 * 60 * 24 * 2),
      attachments: [
        "lab-brief.pdf"
      ]
    }
  });

  const taskProject = await prisma.task.create({
    data: {
      title: "Проект по информационным системам",
      description: "Подготовьте проектное описание сервиса и сценариев его использования.",
      requirements: "Архитектурная схема, use cases, выводы по внедрению.",
      subjectId: subject.id,
      deadline: new Date(Date.now() + 1000 * 60 * 60 * 24 * 6),
      attachments: [
        "project-brief.pdf"
      ]
    }
  });

  const practiceReport = await prisma.report.create({
    data: {
      title: "Отчет по практике",
      taskId: taskPractice.id,
      studentId: student.id,
      fileUrl: "/uploads/demo/report-practice.pdf",
      status: ReportStatus.NEEDS_REVISION
    }
  });

  const courseworkReport = await prisma.report.create({
    data: {
      title: "Курсовая работа",
      taskId: taskCoursework.id,
      studentId: student.id,
      fileUrl: "/uploads/demo/coursework.docx",
      status: ReportStatus.ACCEPTED
    }
  });

  const teacherQueueReport = await prisma.report.create({
    data: {
      title: "Проект по информационным системам",
      taskId: taskProject.id,
      studentId: studentTwo.id,
      fileUrl: "/uploads/demo/project-report.pdf",
      status: ReportStatus.SUBMITTED
    }
  });

  const peerReport = await prisma.report.create({
    data: {
      title: "Лабораторная работа №5",
      taskId: taskLab.id,
      studentId: studentTwo.id,
      fileUrl: "/uploads/demo/lab-peer.zip",
      status: ReportStatus.IN_REVIEW
    }
  });

  await prisma.reportVersion.create({
    data: {
      reportId: practiceReport.id,
      fileUrl: practiceReport.fileUrl,
      note: "Первичная версия"
    }
  });

  await prisma.reportVersion.createMany({
    data: [
      {
        reportId: practiceReport.id,
        fileUrl: "/uploads/demo/report-practice-v2.pdf",
        note: "Версия после первого замечания"
      },
      {
        reportId: courseworkReport.id,
        fileUrl: courseworkReport.fileUrl,
        note: "Итоговая версия"
      },
      {
        reportId: teacherQueueReport.id,
        fileUrl: teacherQueueReport.fileUrl,
        note: "Свежая отправка"
      },
      {
        reportId: peerReport.id,
        fileUrl: peerReport.fileUrl,
        note: "Файл студента из другой группы"
      }
    ]
  });

  await prisma.comment.create({
    data: {
      reportId: practiceReport.id,
      authorId: teacher.id,
      text: "Добавьте список литературы и расширьте выводы по разделу анализа."
    }
  });

  await prisma.comment.create({
    data: {
      reportId: courseworkReport.id,
      authorId: teacher.id,
      text: "Работа принята. Хорошо оформлены диаграммы и выводы."
    }
  });

  await prisma.reportInsight.createMany({
    data: [
      {
        reportId: practiceReport.id,
        structureScore: 68,
        plagiarismScore: 24,
        wordCount: 1820,
        estimatedPages: 8,
        summary:
          'AI-модуль пометил отчет "Отчет по практике" как перспективный, но требующий усиления выводов и списка источников.',
        strengths: [
          "Есть несколько версий и подтвержденный цикл доработки",
          "Формат PDF удобен для браузерного просмотра и защиты"
        ],
        risks: [
          "Нужно усилить заключение и формализацию списка литературы",
          "Статус доработки сигнализирует о незакрытых замечаниях преподавателя"
        ],
        recommendations: [
          "Добавить развернутый список литературы",
          "Сделать выводы более конкретными по каждому этапу практики"
        ],
        detectedSections: ["Титульный лист", "Введение", "Практическая часть", "Выводы и заключение"],
        missingSections: ["Содержание", "Список литературы", "Приложения"],
        similarityMatches: ["Курсовая работа • Сидоров С.С. • Базы данных — 24% совпадений"]
      },
      {
        reportId: courseworkReport.id,
        structureScore: 89,
        plagiarismScore: 13,
        wordCount: 2980,
        estimatedPages: 14,
        summary:
          'AI-модуль оценивает курсовую как одну из самых сильных демонстрационных работ: структура цельная, риски минимальные.',
        strengths: [
          "Принятый статус и финальная версия показывают завершенный workflow",
          "Комментарий преподавателя подтверждает зрелое оформление"
        ],
        risks: [
          "Стоит сохранить PDF-копию рядом с DOCX для быстрой демонстрации"
        ],
        recommendations: [
          "Подготовить краткий one-pager по результатам для презентации",
          "Использовать этот кейс как референс для демонстрации системы"
        ],
        detectedSections: ["Титульный лист", "Содержание", "Введение", "Цель и задачи", "Аналитическая часть", "Практическая часть", "Выводы и заключение", "Список литературы"],
        missingSections: ["Приложения"],
        similarityMatches: []
      },
      {
        reportId: teacherQueueReport.id,
        structureScore: 76,
        plagiarismScore: 21,
        wordCount: 2140,
        estimatedPages: 10,
        summary:
          "Свежая отправка выглядит структурно устойчивой, но преподавателю еще важно проверить полноту выводов и качество аргументации.",
        strengths: [
          "Сценарий хорошо подходит для teacher review queue",
          "Файл готов к inline-preview в браузере"
        ],
        risks: [
          "Без первой проверки студента пока нельзя считать кейс закрытым"
        ],
        recommendations: [
          "Проверить логику выводов и соответствие use cases описанию проекта"
        ],
        detectedSections: ["Титульный лист", "Введение", "Практическая часть", "Выводы и заключение"],
        missingSections: ["Содержание", "Список литературы"],
        similarityMatches: ["Отчет по практике • Иванов И.И. • Веб-разработка — 21% совпадений"]
      },
      {
        reportId: peerReport.id,
        structureScore: 61,
        plagiarismScore: 31,
        wordCount: 940,
        estimatedPages: 4,
        summary:
          "Архивный формат удобен для набора материалов, но снижает прозрачность быстрой проверки и поднимает демонстрационный риск.",
        strengths: [
          "Удобно приложить несколько артефактов в одной отправке"
        ],
        risks: [
          "ZIP не просматривается inline и требует ручного скачивания",
          "Демо-индекс совпадений требует перепроверки шаблонных фрагментов"
        ],
        recommendations: [
          "Добавить PDF-выжимку рядом с архивом",
          "Сократить шаблонные блоки и усилить уникальные выводы"
        ],
        detectedSections: ["Практическая часть"],
        missingSections: ["Титульный лист", "Содержание", "Введение", "Выводы и заключение", "Список литературы"],
        similarityMatches: ["Отчет по практике • Иванов И.И. • Веб-разработка — 31% совпадений"]
      }
    ]
  });

  const notifications = await Promise.all([
    prisma.notification.create({
      data: {
        userId: student.id,
        title: "Требуется доработка отчета",
        message: "Преподаватель оставил замечания к отчету по практике.",
        type: NotificationType.REVIEW
      }
    }),
    prisma.notification.create({
      data: {
        userId: student.id,
        title: "Курсовая работа принята",
        message: "Итоговая версия курсовой работы успешно принята.",
        type: NotificationType.REVIEW
      }
    }),
    prisma.notification.create({
      data: {
        userId: teacher.id,
        title: "Новый отчет на проверке",
        message: "В очередь проверки поступил новый проект по информационным системам.",
        type: NotificationType.SYSTEM
      }
    }),
    prisma.notification.create({
      data: {
        userId: admin.id,
        title: "Система готова к демонстрации",
        message: "Seed-данные успешно загружены.",
        type: NotificationType.SYSTEM
      }
    })
  ]);

  await prisma.notificationDelivery.createMany({
    data: notifications.flatMap((notification) => {
      const owner =
        notification.userId === student.id
          ? student
          : notification.userId === teacher.id
            ? teacher
            : admin;

      return [
        {
          notificationId: notification.id,
          userId: notification.userId,
          channel: NotificationChannel.IN_APP,
          recipient: "in-app-feed",
          provider: "dpo-in-app",
          status: NotificationDeliveryStatus.MOCK_SENT,
          payload: {
            title: notification.title,
            message: notification.message,
            type: notification.type
          }
        },
        {
          notificationId: notification.id,
          userId: notification.userId,
          channel: NotificationChannel.EMAIL,
          recipient: owner.email,
          provider: "mock-email",
          status: NotificationDeliveryStatus.MOCK_SENT,
          payload: {
            title: notification.title,
            message: notification.message,
            type: notification.type
          }
        },
        {
          notificationId: notification.id,
          userId: notification.userId,
          channel: NotificationChannel.TELEGRAM,
          recipient: owner.telegramHandle ?? "not-configured",
          provider: "mock-telegram",
          status: owner.telegramHandle
            ? NotificationDeliveryStatus.MOCK_SENT
            : NotificationDeliveryStatus.SKIPPED,
          errorMessage: owner.telegramHandle ? null : "Telegram handle not configured",
          payload: {
            title: notification.title,
            message: notification.message,
            type: notification.type
          }
        }
      ];
    })
  });
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
