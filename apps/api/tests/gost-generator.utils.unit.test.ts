import { describe, expect, it } from "vitest";

import {
  extractReferences,
  getTemplateMode,
  inferSectionsFromText,
  inferTitle,
  safeSlug
} from "../src/modules/gost-generator/gost-generator.utils.js";

describe("gost generator utilities", () => {
  it("extracts title from the first meaningful heading", () => {
    const title = inferTitle(
      "draft_report.docx",
      "Отчет по учебной практике\n\nНиже идет основной текст документа"
    );

    expect(title).toBe("Отчет по учебной практике");
  });

  it("collects literature items after references heading", () => {
    const references = extractReferences(`
      Введение
      Основная часть
      Список литературы
      1. ГОСТ 7.32-2017
      2. Учебное пособие по проектированию систем
    `);

    expect(references).toEqual([
      "ГОСТ 7.32-2017",
      "Учебное пособие по проектированию систем"
    ]);
  });

  it("adds appendix section when source mentions applications", () => {
    const sections = inferSectionsFromText(
      "Введение\n\nОсновная часть\n\nПрактическая часть\n\nПриложение A. Листинги проекта",
      ["Введение", "Практическая часть"]
    );

    expect(sections.some((section) => section.id === "appendix")).toBe(true);
    expect(sections[1]?.title).toBe("1 ОСНОВНАЯ ЧАСТЬ");
    expect(sections[2]?.title).toBe("2 ПРАКТИЧЕСКАЯ ЧАСТЬ");
  });

  it("distinguishes template modes and keeps safe slugs", () => {
    expect(getTemplateMode(null).mode).toBe("default");
    expect(getTemplateMode("/tmp/template.docx").mode).toBe("custom-docx");
    expect(getTemplateMode("/tmp/template.pdf").mode).toBe("reference-only");
    expect(safeSlug("Отчет по практике №1")).toBe("отчет-по-практике-1");
  });
});
