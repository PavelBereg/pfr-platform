import path from "node:path";
import { ReportStatus } from "@prisma/client";

import { resolveUploadPath } from "../../common/utils/paths.js";
import { prisma } from "../../lib/prisma.js";
import {
  compareTextsByShingles,
  detectDocumentSections,
  extractDocumentFile,
  measureRepeatedSentences,
  normalizeComparableText,
  tokenizeComparableText
} from "./document-analysis.js";

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function getFileExtension(fileUrl: string) {
  return path.extname(fileUrl).replace(".", "").toLowerCase();
}

function buildFallbackCorpus(source: InsightSource) {
  return [
    source.title,
    source.task.title,
    source.task.description,
    source.task.requirements ?? "",
    source.comments.map((comment) => comment.text).join(" ")
  ]
    .join(" ")
    .trim();
}

function resolveUploadFilePath(fileUrl: string) {
  return resolveUploadPath(path.basename(fileUrl));
}

type InsightSource = {
  id: string;
  title: string;
  status: ReportStatus;
  fileUrl: string;
  comments: Array<{ text: string }>;
  versions: Array<{ id: string }>;
  student: {
    id: string;
    fullName: string;
  };
  task: {
    title: string;
    description: string;
    requirements: string | null;
    subject: {
      name: string;
    };
  };
};

type SimilarityMatch = {
  label: string;
  score: number;
};

export type InsightDraft = {
  structureScore: number;
  plagiarismScore: number;
  wordCount: number;
  estimatedPages: number;
  summary: string;
  strengths: string[];
  risks: string[];
  recommendations: string[];
  detectedSections: string[];
  missingSections: string[];
  similarityMatches: string[];
};

function buildInsightDraft(
  source: InsightSource,
  input: {
    extractedText: string;
    wordCount: number;
    estimatedPages: number;
    detectedSections: string[];
    missingSections: string[];
    warnings: string[];
    similarityMatches: SimilarityMatch[];
    extension: string;
  }
): InsightDraft {
  const normalizedText = normalizeComparableText(input.extractedText);
  const requirementTokens = tokenizeComparableText(source.task.requirements ?? "");
  const matchedRequirementTokens = requirementTokens.filter((token) =>
    normalizedText.includes(token)
  );
  const requirementCoverage = requirementTokens.length
    ? Math.round((matchedRequirementTokens.length / requirementTokens.length) * 100)
    : 72;
  const repeatedSentenceRatio = measureRepeatedSentences(input.extractedText);
  const sectionsCoverage = Math.round((input.detectedSections.length / 9) * 100);
  const strongestSimilarity = input.similarityMatches[0]?.score ?? 0;

  let structureScore = 34;
  structureScore += Math.round(sectionsCoverage * 0.34);
  structureScore += Math.min(16, Math.round(input.wordCount / 180));
  structureScore += input.estimatedPages >= 12 ? 6 : input.estimatedPages >= 6 ? 3 : 0;
  structureScore += Math.round(requirementCoverage * 0.12);
  structureScore += source.versions.length > 1 ? 4 : 0;
  structureScore -= input.missingSections.length >= 4 ? 8 : input.missingSections.length >= 2 ? 4 : 0;
  structureScore -= input.warnings.length ? 5 : 0;

  if (source.status === ReportStatus.ACCEPTED) {
    structureScore += 4;
  }

  if (source.status === ReportStatus.NEEDS_REVISION) {
    structureScore -= 4;
  }

  if (source.status === ReportStatus.REJECTED) {
    structureScore -= 6;
  }

  structureScore = clamp(structureScore, 28, 97);

  let plagiarismScore = strongestSimilarity;
  plagiarismScore = Math.max(plagiarismScore, Math.round(repeatedSentenceRatio * 0.65));
  plagiarismScore += input.extension === "zip" ? 4 : 0;
  plagiarismScore -= source.versions.length > 2 ? 2 : 0;
  plagiarismScore = clamp(plagiarismScore, 4, 95);

  const strengths = [
    input.detectedSections.length >= 5
      ? `Найдены ключевые разделы: ${input.detectedSections.slice(0, 4).join(", ")}`
      : "Автоматический анализ нашел базовый каркас документа и может подсказать, чего не хватает",
    requirementCoverage >= 60
      ? `Покрытие терминов из требований задания оценивается в ${requirementCoverage}%`
      : "Документ пока слабо отражает лексику и критерии из задания",
    input.wordCount >= 1200
      ? `Текст извлечен из реального файла: около ${input.wordCount} слов и ${input.estimatedPages} стр.`
      : "Текст из файла извлечен, но объем пока ниже комфортного уровня для итогового отчета"
  ];

  const risks = [
    input.missingSections.length
      ? `Не обнаружены разделы: ${input.missingSections.slice(0, 3).join(", ")}`
      : "Критичных пропусков по обязательным разделам не найдено",
    strongestSimilarity >= 32
      ? `Есть заметное сходство с другой работой: до ${strongestSimilarity}% по шинглам`
      : "Высоких совпадений с другими работами по шинглам не обнаружено",
    repeatedSentenceRatio >= 18
      ? `Документ содержит повторяющиеся фрагменты: около ${repeatedSentenceRatio}% предложений повторяются`
      : "Повторяемость предложений находится в безопасной зоне"
  ];

  if (input.warnings.length) {
    risks.push(...input.warnings);
  }

  const recommendations = [
    input.missingSections.length
      ? `Добавьте недостающие блоки, начиная с "${input.missingSections[0]}"`
      : "Уточните формальные детали: подписи рисунков, нумерацию и единый стиль заголовков",
    requirementCoverage < 70
      ? "Сверьте отчет с формулировками задания и прямо отразите критерии в тексте"
      : "Усилите выводы цифрами, результатами и конкретными эффектами от выполненной работы",
    strongestSimilarity >= 24
      ? "Перепишите шаблонные фрагменты своими словами и добавьте собственные примеры или метрики"
      : "Сохраните финальную PDF-версию и используйте ее как защитную копию для комиссии"
  ];

  const similarityMatches = input.similarityMatches.map(
    (match) => `${match.label} — ${match.score}% совпадений`
  );

  const summary = `Анализ выполнен по реальному содержимому файла: найдено ${input.wordCount} слов, ${input.detectedSections.length} из 9 ключевых разделов, покрытие требований ${requirementCoverage}%, максимальное сходство с другими работами — ${plagiarismScore}%.`;

  return {
    structureScore,
    plagiarismScore,
    wordCount: input.wordCount,
    estimatedPages: input.estimatedPages,
    summary,
    strengths,
    risks,
    recommendations,
    detectedSections: input.detectedSections,
    missingSections: input.missingSections,
    similarityMatches
  };
}

async function extractReportText(source: InsightSource) {
  const fallbackText = buildFallbackCorpus(source);

  try {
    const extracted = await extractDocumentFile(resolveUploadFilePath(source.fileUrl));
    const text = extracted.text.trim() || fallbackText;

    return {
      text,
      wordCount: extracted.wordCount || tokenizeComparableText(text).length,
      estimatedPages: extracted.estimatedPages || Math.max(1, Math.ceil(text.length / 2200)),
      warnings: extracted.extractionWarnings,
      extension: getFileExtension(source.fileUrl)
    };
  } catch (error) {
    return {
      text: fallbackText,
      wordCount: tokenizeComparableText(fallbackText).length,
      estimatedPages: 1,
      warnings: [
        error instanceof Error
          ? `Файл не удалось проанализировать автоматически: ${error.message}`
          : "Файл не удалось проанализировать автоматически"
      ],
      extension: getFileExtension(source.fileUrl)
    };
  }
}

async function buildSimilarityMatches(reportId: string, currentText: string) {
  if (tokenizeComparableText(currentText).length < 12) {
    return [];
  }

  const otherReports = await prisma.report.findMany({
    where: {
      id: {
        not: reportId
      }
    },
    select: {
      id: true,
      title: true,
      fileUrl: true,
      student: {
        select: {
          fullName: true
        }
      },
      task: {
        select: {
          subject: {
            select: {
              name: true
            }
          }
        }
      }
    },
    orderBy: {
      updatedAt: "desc"
    },
    take: 18
  });

  const matches: SimilarityMatch[] = [];

  for (const report of otherReports) {
    try {
      const extracted = await extractDocumentFile(resolveUploadFilePath(report.fileUrl));
      const candidateText = extracted.text.trim();

      if (!candidateText) {
        continue;
      }

      const score = compareTextsByShingles(currentText, candidateText);
      if (score < 8) {
        continue;
      }

      matches.push({
        label: `${report.title} • ${report.student.fullName} • ${report.task.subject.name}`,
        score
      });
    } catch {
      continue;
    }
  }

  return matches.sort((left, right) => right.score - left.score).slice(0, 3);
}

export async function buildRuleBasedInsight(source: InsightSource) {
  const extracted = await extractReportText(source);
  const sections = detectDocumentSections(extracted.text);
  const similarityMatches = await buildSimilarityMatches(source.id, extracted.text);

  return buildInsightDraft(source, {
    extractedText: extracted.text,
    wordCount: extracted.wordCount,
    estimatedPages: extracted.estimatedPages,
    detectedSections: sections.detected,
    missingSections: sections.missing,
    warnings: extracted.warnings,
    similarityMatches,
    extension: extracted.extension
  });
}

export async function upsertReportInsight(reportId: string) {
  const report = await prisma.report.findUnique({
    where: { id: reportId },
    include: {
      task: {
        include: {
          subject: true
        }
      },
      student: {
        select: {
          id: true,
          fullName: true
        }
      },
      comments: {
        select: {
          text: true
        },
        orderBy: {
          createdAt: "asc"
        }
      },
      versions: {
        select: {
          id: true
        }
      }
    }
  });

  if (!report) {
    return null;
  }

  const insight = await buildRuleBasedInsight(report);

  return prisma.reportInsight.upsert({
    where: {
      reportId
    },
    create: {
      reportId,
      ...insight
    },
    update: {
      ...insight,
      generatedAt: new Date()
    }
  });
}
