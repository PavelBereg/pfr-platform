import path from "node:path";
import fs from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const workspace = path.join(root, "outputs", "manual-deliverables", "presentations", "pfr-defense");
const slidesDir = path.join(workspace, "slides");
const previewDir = path.join(workspace, "preview");
const layoutDir = path.join(workspace, "layout");
const out = path.join(root, "deliverables", "PFR_platform_for_student_report_Презентация.pptx");
const manifest = path.join(workspace, "artifact-build-manifest.json");
const contactSheet = path.join(previewDir, "contact-sheet.png");

const assets = path.join(root, "deliverables", "assets");
const commonModule = path.join(root, "tools", "deliverables", "presentation_common.mjs");
const darkVisualsScript = path.join(root, "tools", "deliverables", "pitch_dark_visuals.py");

const slideDefs = [
  {
    name: "slide-01.mjs",
    source: `
      import path from "node:path";
      import { createCoverSlide } from ${JSON.stringify(pathToFileURL(commonModule))};
      export default async function slide01(presentation, ctx) {
        const assets = ${JSON.stringify(assets)};
        return createCoverSlide(presentation, ctx, {
          pageNumber: 1,
          title: "PFR Platform:\\nОт идеи до образовательной экосистемы",
          subtitle: "Единая платформа для подготовки, сдачи и AI-проверки учебных отчётов.",
          tags: ["Premium product", "Student / Teacher / Admin", "AI + ГОСТ", "Real-time"],
          heroPath: path.join(assets, "pitch-hero-network.png"),
        });
      }
    `,
  },
  {
    name: "slide-02.mjs",
    source: `
      import path from "node:path";
      import { createBaseSlide, addCard, addScreenshot, COLORS } from ${JSON.stringify(pathToFileURL(commonModule))};
      export default async function slide02(presentation, ctx) {
        const slide = createBaseSlide(presentation, ctx, {
          title: "Проблема: хаос в образовательном процессе",
          subtitle: "Три роли видят одну и ту же боль по-разному, но страдают от одного и того же разрыва системы.",
          pageNumber: 2,
        });
        const assets = ${JSON.stringify(assets)};
        addCard(slide, ctx, {
          x: 44, y: 182, w: 396, h: 152,
          title: "Студенты",
          body: "Потерянные дедлайны, задания и комментарии в разных чатах и письмах.",
          accent: COLORS.blue,
          bodySize: 12,
        });
        addCard(slide, ctx, {
          x: 44, y: 354, w: 396, h: 152,
          title: "Преподаватели",
          body: "Сотни файлов и ручная проверка без единой очереди review и прозрачных статусов.",
          accent: COLORS.purple,
          bodySize: 12,
        });
        addCard(slide, ctx, {
          x: 44, y: 526, w: 396, h: 152,
          title: "Администрация",
          body: "Нет аналитики, прозрачности и цельного контура управления потоком обучения.",
          accent: COLORS.green,
          bodySize: 12,
        });
        await addScreenshot(slide, ctx, {
          path: path.join(assets, "pitch-problem-dark.png"),
          x: 470, y: 182, w: 766, h: 496,
          title: "Системная карта проблемы",
          note: "Три локальные боли сходятся в один разрыв образовательного процесса"
        });
        return slide;
      }
    `,
  },
  {
    name: "slide-03.mjs",
    source: `
      import path from "node:path";
      import { createBaseSlide, addCard, addScreenshot, COLORS } from ${JSON.stringify(pathToFileURL(commonModule))};
      export default async function slide03(presentation, ctx) {
        const slide = createBaseSlide(presentation, ctx, {
          title: "Эволюция продукта",
          subtitle: "От простого upload-сервиса к платформе с ролевой моделью, бизнес-логикой и AI-генератором ГОСТа.",
          pageNumber: 3,
        });
        const assets = ${JSON.stringify(assets)};
        await addScreenshot(slide, ctx, {
          path: path.join(assets, "pitch-evolution-dark.png"),
          x: 44, y: 182, w: 842, h: 500,
          title: "Карта роста продукта",
          note: "Upload → Roles → Logic → Platform"
        });
        addCard(slide, ctx, {
          x: 916, y: 182, w: 320, h: 204,
          title: "Первая трансформация",
          body: "Проект перестал строиться от таблиц базы и начал проектироваться от ролей и пользовательских сценариев.",
          accent: COLORS.blue,
        });
        addCard(slide, ctx, {
          x: 916, y: 404, w: 320, h: 278,
          title: "Главный сдвиг",
          body: "PFR вырос не количественно, а качественно: от хранения файлов к управлению жизненным циклом отчёта. Именно это превращает сервис в полноценный образовательный продукт, а не в очередной учебный CRUD.",
          accent: COLORS.green,
        });
        return slide;
      }
    `,
  },
  {
    name: "slide-04.mjs",
    source: `
      import path from "node:path";
      import { createBaseSlide, addScreenshot, addCard, COLORS } from ${JSON.stringify(pathToFileURL(commonModule))};
      export default async function slide04(presentation, ctx) {
        const slide = createBaseSlide(presentation, ctx, {
          title: "Архитектура: единый механизм",
          subtitle: "Три роли — одна экосистема. У каждого свой интерфейс, но данные едины.",
          pageNumber: 4,
        });
        const assets = ${JSON.stringify(assets)};
        await addScreenshot(slide, ctx, {
          path: path.join(assets, "pitch-architecture-dark.png"),
          x: 44, y: 168, w: 702, h: 448,
          title: "Общая схема платформы",
          note: "Student / Teacher / Admin UI → Unified API → Shared Data Core"
        });
        addCard(slide, ctx, {
          x: 778, y: 168, w: 458, h: 136,
          title: "Student layer",
          body: "Дашборд, отчёты, задания, календарь, уведомления и ГОСТ-генератор образуют единый сценарий подготовки и сдачи.",
          accent: COLORS.blue,
        });
        addCard(slide, ctx, {
          x: 778, y: 322, w: 458, h: 136,
          title: "Teacher layer",
          body: "Review Center, очередь проверок, карточка отчёта, комментарии и смена статусов превращают проверку в управляемый поток.",
          accent: COLORS.purple,
        });
        addCard(slide, ctx, {
          x: 778, y: 476, w: 458, h: 140,
          title: "Admin layer",
          body: "CRM-контур для пользователей, групп, дисциплин, дедлайнов и аналитики даёт полный контроль над образовательным циклом.",
          accent: COLORS.green,
        });
        return slide;
      }
    `,
  },
  {
    name: "slide-05.mjs",
    source: `
      import path from "node:path";
      import { createBaseSlide, addScreenshot, addCard, COLORS } from ${JSON.stringify(pathToFileURL(commonModule))};
      export default async function slide05(presentation, ctx) {
        const slide = createBaseSlide(presentation, ctx, {
          title: "Инженерный фундамент",
          subtitle: "Стек выбран не ради хайпа, а для скорости, безопасности и масштабируемости.",
          pageNumber: 5,
        });
        const assets = ${JSON.stringify(assets)};
        await addScreenshot(slide, ctx, {
          path: path.join(assets, "pitch-stack-dark.png"),
          x: 44, y: 168, w: 740, h: 474,
          title: "Стек технологий",
          note: "Frontend · Backend · Database · QA & Ops"
        });
        addCard(slide, ctx, {
          x: 816, y: 168, w: 420, h: 132,
          title: "Frontend",
          body: "Next.js + Tailwind CSS формируют быстрый, адаптивный и продуктовый интерфейс уровня SaaS-платформы.",
          accent: COLORS.blue,
        });
        addCard(slide, ctx, {
          x: 816, y: 318, w: 420, h: 132,
          title: "Backend + Data",
          body: "Express.js + Prisma ORM + PostgreSQL дают строгую бизнес-логику, типизацию и связанную доменную модель.",
          accent: COLORS.purple,
        });
        addCard(slide, ctx, {
          x: 816, y: 468, w: 420, h: 132,
          title: "QA & Ops",
          body: "Docker Compose и Playwright обеспечивают воспроизводимость стенда и реальную проверку пользовательских сценариев.",
          accent: COLORS.green,
        });
        return slide;
      }
    `,
  },
  {
    name: "slide-06.mjs",
    source: `
      import path from "node:path";
      import { createBaseSlide, addScreenshot, addCard, addMetric, COLORS } from ${JSON.stringify(pathToFileURL(commonModule))};
      export default async function slide06(presentation, ctx) {
        const slide = createBaseSlide(presentation, ctx, {
          title: "Опыт студента: фокус на задаче",
          subtitle: "Единый дашборд, прозрачные дедлайны и трекинг статусов в реальном времени. Никакой бюрократии.",
          pageNumber: 6,
        });
        const assets = ${JSON.stringify(assets)};
        await addScreenshot(slide, ctx, {
          path: path.join(assets, "dashboard.png"),
          x: 44, y: 170, w: 700, h: 432,
          title: "Тёмный dashboard студента",
          note: "Центр входа в задания, отчёты, дедлайны и уведомления"
        });
        addMetric(slide, ctx, { x: 780, y: 170, w: 214, h: 96, value: "Live", label: "статусы проверки", accent: COLORS.blue });
        addMetric(slide, ctx, { x: 1010, y: 170, w: 226, h: 96, value: "Clear", label: "дедлайны и задачи", accent: COLORS.purple });
        addCard(slide, ctx, {
          x: 780, y: 286, w: 456, h: 144,
          title: "Главное ощущение продукта",
          body: "Студенту не нужно искать отчёт по папкам и уточнять статус вручную. Вся работа собирается в одном интерфейсе: от задания до принятой версии.",
          accent: COLORS.blue,
        });
        addCard(slide, ctx, {
          x: 780, y: 448, w: 456, h: 154,
          title: "Что видно в интерфейсе",
          body: "Статусы, напоминания, загрузка, комментарии, повторная отправка, календарь и переход к генерации по ГОСТ без лишней рутины.",
          accent: COLORS.green,
        });
        return slide;
      }
    `,
  },
  {
    name: "slide-07.mjs",
    source: `
      import path from "node:path";
      import { createBaseSlide, addScreenshot, addCard, COLORS } from ${JSON.stringify(pathToFileURL(commonModule))};
      export default async function slide07(presentation, ctx) {
        const slide = createBaseSlide(presentation, ctx, {
          title: "Опыт преподавателя и администратора",
          subtitle: "Два разных управленческих интерфейса внутри одной платформы.",
          pageNumber: 7,
        });
        const assets = ${JSON.stringify(assets)};
        await addScreenshot(slide, ctx, {
          path: path.join(assets, "teacher.png"),
          x: 44, y: 168, w: 576, h: 392,
          title: "Преподаватель · Review Center",
          note: "Очередь проверки работ, KPI и быстрые review-решения"
        });
        await addScreenshot(slide, ctx, {
          path: path.join(assets, "admin-users.png"),
          x: 660, y: 168, w: 576, h: 392,
          title: "Администратор · CRM Control",
          note: "Пользователи, роли, массовые действия и контроль дедлайнов"
        });
        addCard(slide, ctx, {
          x: 44, y: 584, w: 576, h: 124,
          title: "Teacher side",
          body: "Преподаватель получает единый review-поток: быстро открывает работу, оставляет комментарий и меняет статус без ручного хаоса в почте и чатах.",
          accent: COLORS.purple,
        });
        addCard(slide, ctx, {
          x: 660, y: 584, w: 576, h: 124,
          title: "Admin side",
          body: "Админ работает как в CRM: массовые операции, архивирование, управление дисциплинами и прозрачный контроль всего образовательного контура.",
          accent: COLORS.green,
        });
        return slide;
      }
    `,
  },
  {
    name: "slide-08.mjs",
    source: `
      import path from "node:path";
      import { createBaseSlide, addScreenshot, addCard, COLORS } from ${JSON.stringify(pathToFileURL(commonModule))};
      export default async function slide08(presentation, ctx) {
        const slide = createBaseSlide(presentation, ctx, {
          title: "Киллер-фичи: магия продукта",
          subtitle: "Три возможности, которые выводят платформу за пределы типовой CRUD-системы.",
          pageNumber: 8,
        });
        const assets = ${JSON.stringify(assets)};
        addCard(slide, ctx, {
          x: 44, y: 176, w: 368, h: 286,
          title: "AI-помощник",
          body: "Умный анализ структуры текста, предупреждения по разделам и подсказки по доработке делают систему не только хранилищем, но и помощником автора.",
          accent: COLORS.blue,
        });
        addCard(slide, ctx, {
          x: 436, y: 176, w: 408, h: 286,
          title: "ГОСТ-генератор",
          body: "Сервис автоматически собирает понятный DOCX по ГОСТ из исходного материала, шаблона и редактируемых секций — в один клик.",
          accent: COLORS.purple,
        });
        addCard(slide, ctx, {
          x: 868, y: 176, w: 368, h: 286,
          title: "Real-time",
          body: "Статусы, решения и уведомления обновляются живо, без перезагрузки страницы. Это создаёт ощущение настоящего цифрового рабочего процесса.",
          accent: COLORS.green,
        });
        await addScreenshot(slide, ctx, {
          path: path.join(assets, "pitch-gost-dark.png"),
          x: 44, y: 488, w: 580, h: 220,
          title: "AI + ГОСТ pipeline",
          note: "Загрузка → разбор → анализ → редактирование → DOCX"
        });
        await addScreenshot(slide, ctx, {
          path: path.join(assets, "pitch-realtime-flow-dark.png"),
          x: 648, y: 488, w: 588, h: 220,
          title: "Realtime event mesh",
          note: "Действие студента → AI → review → уведомление и live-обновление"
        });
        return slide;
      }
    `,
  },
  {
    name: "slide-09.mjs",
    source: `
      import path from "node:path";
      import { createBaseSlide, addScreenshot, addMetric, addCard, COLORS } from ${JSON.stringify(pathToFileURL(commonModule))};
      export default async function slide09(presentation, ctx) {
        const slide = createBaseSlide(presentation, ctx, {
          title: "100% инженерная надёжность",
          subtitle: "Мы не показываем мокапы. Система покрыта автотестами и полным набором пользовательских сценариев.",
          pageNumber: 9,
        });
        const assets = ${JSON.stringify(assets)};
        await addScreenshot(slide, ctx, {
          path: path.join(assets, "pitch-reliability-dark.png"),
          x: 44, y: 172, w: 466, h: 454,
          title: "Надёжность как часть продукта",
          note: "Не дизайн ради дизайна, а проверяемая система"
        });
        addMetric(slide, ctx, { x: 542, y: 172, w: 214, h: 102, value: "19", label: "E2E-тестов (Playwright)", accent: COLORS.blue });
        addMetric(slide, ctx, { x: 774, y: 172, w: 214, h: 102, value: "42", label: "API-теста", accent: COLORS.green });
        addMetric(slide, ctx, { x: 1006, y: 172, w: 230, h: 102, value: "100%", label: "user-flows покрыто", accent: COLORS.purple });
        addCard(slide, ctx, {
          x: 542, y: 304, w: 694, h: 160,
          title: "Что это означает на практике",
          body: "Регистрация, student journey, teacher review, admin CRUD, генератор по ГОСТ, уведомления, realtime, responsive и role-based интерфейсы не просто нарисованы — они реально проверяются скриптами.",
          accent: COLORS.blue,
        });
        addCard(slide, ctx, {
          x: 542, y: 486, w: 694, h: 140,
          title: "Итог для защиты",
          body: "На финальной демонстрации показывается живой продукт, а не эффектная картинка. Тестовый контур подтверждает, что ключевые сценарии действительно работают от начала до конца.",
          accent: COLORS.green,
        });
        return slide;
      }
    `,
  },
  {
    name: "slide-10.mjs",
    source: `
      import path from "node:path";
      import { createBaseSlide, addCard, addScreenshot, COLORS } from ${JSON.stringify(pathToFileURL(commonModule))};
      export default async function slide10(presentation, ctx) {
        const slide = createBaseSlide(presentation, ctx, {
          title: "Roadmap и итог",
          subtitle: "PFR — это уже готовый full-stack продукт, который можно внедрять и масштабировать.",
          pageNumber: 10,
        });
        const assets = ${JSON.stringify(assets)};
        await addScreenshot(slide, ctx, {
          path: path.join(assets, "pitch-roadmap-dark.png"),
          x: 44, y: 176, w: 760, h: 470,
          title: "Карта масштабирования",
          note: "Now → Next → Future"
        });
        addCard(slide, ctx, {
          x: 836, y: 176, w: 400, h: 204,
          title: "Что уже готово",
          body: "Единая ролевая платформа, AI-помощник, ГОСТ-генератор, CRM-контур, analytics, автотесты и demo-ready запуск.",
          accent: COLORS.blue,
        });
        addCard(slide, ctx, {
          x: 836, y: 398, w: 400, h: 248,
          title: "Финальный тезис",
          body: "PFR Platform — это не учебный макет и не демонстрационный CRUD. Это связная образовательная экосистема, которая объединяет идею, архитектуру, стек, UX и инженерную надёжность в одном продукте. Мы готовы к внедрению и масштабированию.",
          accent: COLORS.purple,
          bodySize: 15,
        });
        return slide;
      }
    `,
  },
  {
    name: "slide-11.mjs",
    source: `
      import { createBaseSlide, addCard, COLORS } from ${JSON.stringify(pathToFileURL(commonModule))};
      export default async function slide11(presentation, ctx) {
        const slide = createBaseSlide(presentation, ctx, {
          title: "GitHub и исходный код",
          subtitle: "Отдельный слайд для ссылки на репозиторий, архив проекта и быстрой навигации комиссии.",
          pageNumber: 11,
        });
        addCard(slide, ctx, {
          x: 44, y: 184, w: 584, h: 432,
          title: "Что разместить здесь",
          body: "1. Ссылку на GitHub-репозиторий.\\n2. Ссылку на архив проекта.\\n3. При необходимости — короткое описание ветки, тега релиза или commit hash финальной версии.",
          accent: COLORS.blue,
          bodySize: 17,
        });
        addCard(slide, ctx, {
          x: 652, y: 184, w: 584, h: 198,
          title: "Место под ссылку",
          body: "https://github.com/<username>/pfr-platform\\n\\nЗамените этот placeholder на реальный URL перед защитой.",
          accent: COLORS.purple,
          bodySize: 20,
        });
        addCard(slide, ctx, {
          x: 652, y: 404, w: 584, h: 212,
          title: "Что это даёт на защите",
          body: "Комиссия сразу видит, где лежит исходный код, как он запускается и что проект существует как реальный инженерный артефакт, а не только как презентация и видео.",
          accent: COLORS.green,
          bodySize: 16,
        });
        return slide;
      }
    `,
  },
];

function pathToFileURL(filePath) {
  const resolved = path.resolve(filePath);
  return `file://${resolved}`;
}

async function writeBlob(filePath, blob) {
  await fs.writeFile(filePath, new Uint8Array(await blob.arrayBuffer()));
}

function contentTypeFromPath(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === ".png") return "image/png";
  if (ext === ".jpg" || ext === ".jpeg") return "image/jpeg";
  if (ext === ".webp") return "image/webp";
  if (ext === ".svg") return "image/svg+xml";
  return "application/octet-stream";
}

function createCtx() {
  const fonts = {
    title: "Avenir Next",
    body: "Avenir Next",
  };

  return {
    fonts,
    line(fill = "transparent", width = 0, style = "solid") {
      return { style, fill, width };
    },
    addText(slide, options) {
      const shape = slide.shapes.add({
        geometry: "textbox",
        position: { left: options.x, top: options.y, width: options.w, height: options.h },
        fill: "none",
        line: { style: "solid", fill: "none", width: 0 },
      });
      shape.text = options.text ?? "";
      shape.text.style = {
        fontSize: options.fontSize ?? 14,
        bold: options.bold ?? false,
        color: options.color ?? "#FFFFFF",
        alignment: options.align ?? "left",
        verticalAlignment:
          options.valign === "middle" ? "middle" : options.valign === "bottom" ? "bottom" : "top",
        typeface: options.face ?? fonts.body,
        wrap: "square",
        autoFit: "shrinkText",
      };
      return shape;
    },
    addShape(slide, options) {
      const geometry = options.geometry ?? "rect";
      const thinShape = (options.w ?? 0) <= 4 || (options.h ?? 0) <= 4;
      const allowRounded = !thinShape && geometry !== "ellipse" && geometry !== "line";
      return slide.shapes.add({
        geometry,
        position: { left: options.x, top: options.y, width: options.w, height: options.h },
        fill: options.fill ?? "#FFFFFF",
        line: options.line ?? { style: "solid", fill: "none", width: 0 },
        ...(allowRounded ? { borderRadius: options.borderRadius ?? "rounded-xl" } : {}),
        ...(options.shadow ? { shadow: options.shadow } : {}),
      });
    },
    async addImage(slide, options) {
      const bytes = await fs.readFile(options.path);
      return slide.images.add({
        blob: bytes,
        contentType: contentTypeFromPath(options.path),
        alt: options.alt ?? "",
        fit: options.fit ?? "contain",
        position: { left: options.x, top: options.y, width: options.w, height: options.h },
        geometry: options.geometry ?? "roundRect",
        borderRadius: options.borderRadius ?? "rounded-xl",
      });
    },
  };
}

async function ensurePitchVisuals() {
  await execFileAsync("python3", [darkVisualsScript], { cwd: root });
}

async function main() {
  const artifactToolPath =
    "/Users/pavelberezhnoy/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/@oai/artifact-tool/dist/artifact_tool.mjs";
  const { Presentation, PresentationFile } = await import(pathToFileURL(artifactToolPath));

  await ensurePitchVisuals();

  await fs.mkdir(workspace, { recursive: true });
  await fs.rm(slidesDir, { recursive: true, force: true });
  await fs.rm(previewDir, { recursive: true, force: true });
  await fs.rm(layoutDir, { recursive: true, force: true });
  await fs.mkdir(slidesDir, { recursive: true });
  await fs.mkdir(previewDir, { recursive: true });
  await fs.mkdir(layoutDir, { recursive: true });

  for (const slide of slideDefs) {
    await fs.writeFile(path.join(slidesDir, slide.name), slide.source.trim() + "\n", "utf8");
  }

  const presentation = Presentation.create({
    slideSize: { width: 1280, height: 720 },
  });
  const ctx = createCtx();

  const sourceNotes = [
    "Источники содержимого презентации:",
    "1. Реальные UI-скриншоты приложения в dark mode: deliverables/assets/*.png",
    "2. Pitch-визуалы и схемы: deliverables/assets/pitch-*.png",
    "3. Официальные логотипы технологий: deliverables/brand-logos/*.svg",
    "4. Тестовые показатели: 19 Playwright E2E, 42 API tests, 100% ключевых user-flows",
    "5. Демонстрационный сценарий продукта: student / teacher / admin / AI / ГОСТ / realtime",
  ].join("\n");
  await fs.writeFile(path.join(workspace, "source-notes.txt"), sourceNotes, "utf8");

  const slidePlan = [
    "PFR Platform — Premium Dark Pitch Deck",
    "01. Обложка",
    "02. Проблема",
    "03. Эволюция продукта",
    "04. Архитектура",
    "05. Инженерный фундамент",
    "06. Опыт студента",
    "07. Опыт преподавателя и админа",
    "08. Киллер-фичи",
    "09. Инженерная надёжность",
    "10. Roadmap и итог",
    "11. GitHub и исходный код",
  ].join("\n");
  await fs.writeFile(path.join(workspace, "slide-plan.txt"), slidePlan, "utf8");

  for (const slideDef of slideDefs) {
    const modulePath = pathToFileURL(path.join(slidesDir, slideDef.name)) + `?v=${Date.now()}-${slideDef.name}`;
    const slideModule = await import(modulePath);
    await slideModule.default(presentation, ctx);
  }

  const slideTitles = [];
  for (let index = 0; index < presentation.slides.items.length; index += 1) {
    const slide = presentation.slides.items[index];
    const stem = `slide-${String(index + 1).padStart(2, "0")}`;
    const previewBlob = await presentation.export({ slide, format: "png", scale: 1 });
    await writeBlob(path.join(previewDir, `${stem}.png`), previewBlob);
    const layoutBlob = await slide.export({ format: "layout" });
    await fs.writeFile(path.join(layoutDir, `${stem}.layout.json`), await layoutBlob.text(), "utf8");
    slideTitles.push(stem);
  }

  try {
    const contactBlob = await presentation.export({ format: "png", montage: true, scale: 1 });
    await writeBlob(contactSheet, contactBlob);
  } catch (error) {
    console.warn("Could not export contact sheet via montage:", error);
  }

  const pptx = await PresentationFile.exportPptx(presentation);
  await pptx.save(out);

  await fs.writeFile(
    manifest,
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        out,
        previewDir,
        layoutDir,
        contactSheet,
        slideCount: presentation.slides.items.length,
        slides: slideTitles,
      },
      null,
      2,
    ),
    "utf8",
  );

  console.log(out);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
