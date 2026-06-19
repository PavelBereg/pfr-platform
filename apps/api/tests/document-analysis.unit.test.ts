import { describe, expect, it } from "vitest";

import {
  compareTextsByShingles,
  detectDocumentSections,
  extractDocumentBuffer,
  measureRepeatedSentences,
  tokenizeComparableText
} from "../src/modules/reports/document-analysis.js";

describe("document analysis utilities", () => {
  it("extracts text from a simple PDF buffer", () => {
    const pdfBuffer = Buffer.from(
      `%PDF-1.4
1 0 obj
<< /Type /Catalog /Pages 2 0 R >>
endobj
2 0 obj
<< /Type /Pages /Count 1 /Kids [3 0 R] >>
endobj
3 0 obj
<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 144] /Contents 4 0 R >>
endobj
4 0 obj
<< /Length 91 >>
stream
BT
/F1 16 Tf
36 84 Td
(Введение) Tj
0 -18 Td
(Заключение и список литературы) Tj
ET
endstream
endobj
xref
0 5
0000000000 65535 f
trailer
<< /Root 1 0 R /Size 5 >>
startxref
0
%%EOF`,
      "utf8"
    );

    const extracted = extractDocumentBuffer(pdfBuffer, "demo.pdf");

    expect(extracted.format).toBe("pdf");
    expect(extracted.text).toContain("Введение");
    expect(extracted.wordCount).toBeGreaterThan(1);
  });

  it("detects report sections and repeated phrases", () => {
    const text = `
      Титульный лист
      Содержание
      Введение
      Цель и задачи проекта.
      Практическая часть описывает реализацию.
      Заключение и выводы.
      Заключение и выводы.
    `;

    const sections = detectDocumentSections(text);
    expect(sections.detected).toContain("Введение");
    expect(sections.missing).toContain("Список литературы");
    expect(measureRepeatedSentences(text)).toBeGreaterThan(0);
  });

  it("computes higher similarity for close texts", () => {
    const left = tokenizeComparableText(
      "введение анализ системы практическая часть выводы список литературы приложение"
    ).join(" ");
    const right = tokenizeComparableText(
      "введение анализ системы практическая часть выводы список литературы приложение и итоги"
    ).join(" ");
    const unrelated = tokenizeComparableText("совсем другой набор слов для проверки отличий").join(" ");

    expect(compareTextsByShingles(left, right)).toBeGreaterThan(compareTextsByShingles(left, unrelated));
  });
});
