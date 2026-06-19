import path from "node:path";

import { normalizeComparableText } from "../reports/document-analysis.js";

export type GostSectionDraft = {
  id: string;
  title: string;
  content: string;
  required: boolean;
};

export function splitParagraphs(text: string) {
  return text
    .replace(/\r/g, "")
    .split(/\n{2,}/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export function safeSlug(value: string) {
  return (
    value
      .toLowerCase()
      .replace(/[^a-zа-я0-9]+/gi, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 80) || "report"
  );
}

export function chunkText(paragraphs: string[], startRatio: number, endRatio: number) {
  if (!paragraphs.length) {
    return "";
  }

  const start = Math.floor(paragraphs.length * startRatio);
  const end = Math.max(start + 1, Math.ceil(paragraphs.length * endRatio));
  return paragraphs.slice(start, end).join("\n\n").trim();
}

export function inferTitle(sourceOriginalName: string, normalizedText: string) {
  const fromHeading = normalizedText
    .split("\n")
    .map((line) => line.trim())
    .find((line) => line.length >= 8 && line.length <= 120);

  if (fromHeading) {
    return fromHeading.replace(/\s+/g, " ");
  }

  return path.basename(sourceOriginalName, path.extname(sourceOriginalName)).replace(/[_-]+/g, " ");
}

export function extractReferences(text: string) {
  const normalized = text.replace(/\r/g, "");
  const match = normalized.match(/(?:список литературы|использованных источников)([\s\S]*)$/i);

  if (!match?.[1]) {
    return [];
  }

  return match[1]
    .split(/\n+/)
    .map((line) => line.trim().replace(/^\d+[.)-]?\s*/, "").trim())
    .filter((line) => line.length >= 10)
    .slice(0, 20);
}

export function inferSectionsFromText(text: string, detectedSections: string[]) {
  const paragraphs = splitParagraphs(text);
  const compactText = normalizeComparableText(text);

  const introduction = chunkText(paragraphs, 0, 0.18) || text.slice(0, 1200);
  const analytic = chunkText(paragraphs, 0.18, 0.52) || text.slice(1200, 3200);
  const practical = chunkText(paragraphs, 0.52, 0.86) || text.slice(3200, 5200);
  const conclusion = chunkText(paragraphs, 0.86, 1) || paragraphs.slice(-2).join("\n\n");

  const sections: GostSectionDraft[] = [
    {
      id: "introduction",
      title: "ВВЕДЕНИЕ",
      content: introduction || "Сформулируйте цель работы, актуальность и ожидаемый результат.",
      required: true
    },
    {
      id: "analytic",
      title: detectedSections.includes("Аналитическая часть")
        ? "1 АНАЛИТИЧЕСКАЯ ЧАСТЬ"
        : "1 ОСНОВНАЯ ЧАСТЬ",
      content:
        analytic ||
        "Опишите предметную область, требования, методы, использованные источники и постановку задачи.",
      required: true
    },
    {
      id: "practical",
      title: detectedSections.includes("Практическая часть")
        ? "2 ПРАКТИЧЕСКАЯ ЧАСТЬ"
        : "2 РЕЗУЛЬТАТЫ И РЕАЛИЗАЦИЯ",
      content:
        practical ||
        "Опишите реализацию, используемые инструменты, ход выполнения работы и полученные результаты.",
      required: true
    },
    {
      id: "conclusion",
      title: "ЗАКЛЮЧЕНИЕ",
      content:
        conclusion ||
        "Сформулируйте выводы по работе, достигнутые результаты и дальнейшие направления развития.",
      required: true
    }
  ];

  if (/приложени/i.test(compactText)) {
    sections.push({
      id: "appendix",
      title: "ПРИЛОЖЕНИЕ",
      content:
        "Добавьте таблицы, листинги, схемы или дополнительные материалы, которые должны войти в приложение.",
      required: false
    });
  }

  return sections;
}

export function getTemplateMode(templateFilePath?: string | null) {
  if (!templateFilePath) {
    return {
      mode: "default" as const,
      templateApplied: false,
      note: "Используется встроенный ГОСТ-профиль: Times New Roman 14 pt, 1.5 интервал, стандартные поля."
    };
  }

  if (path.extname(templateFilePath).toLowerCase() === ".docx") {
    return {
      mode: "custom-docx" as const,
      templateApplied: true,
      note: "Загруженный DOCX-шаблон будет использован как источник стилей, полей и базового оформления."
    };
  }

  return {
    mode: "reference-only" as const,
    templateApplied: false,
    note: "PDF-шаблон сохранен как справочный файл, а оформление будет выполнено по встроенному ГОСТ-профилю."
  };
}
