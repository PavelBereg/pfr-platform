import { execFile } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { StatusCodes } from "http-status-codes";

import { AppError } from "../../common/errors/app-error.js";
import { resolveApiPath, resolveUploadPath } from "../../common/utils/paths.js";
import { prisma } from "../../lib/prisma.js";
import { detectDocumentSections, extractDocumentFile } from "../reports/document-analysis.js";
import {
  extractReferences,
  getTemplateMode,
  inferSectionsFromText,
  inferTitle,
  safeSlug,
  type GostSectionDraft
} from "./gost-generator.utils.js";

const execFileAsync = promisify(execFile);
const PYTHON_BIN = process.env.PYTHON_BIN || "python3";
const PYTHON_SCRIPT = resolveApiPath("scripts", "gost_generate_report.py");
const DEFAULT_TEMPLATE = resolveApiPath("assets", "gost-template.docx");
const generatorRoot = resolveUploadPath("gost");
const draftsRoot = path.join(generatorRoot, "drafts");
const generatedRoot = path.join(generatorRoot, "generated");

type CurrentUser = {
  id: string;
  role: "STUDENT" | "TEACHER" | "ADMIN";
};

type AnalyzeInput = {
  sourceFilePath: string;
  sourceOriginalName: string;
  templateFilePath?: string | null;
  templateOriginalName?: string | null;
};

type SectionDraft = {
  id: GostSectionDraft["id"];
  title: GostSectionDraft["title"];
  content: GostSectionDraft["content"];
  required: GostSectionDraft["required"];
};

type MetadataDraft = {
  reportTitle: string;
  workType: string;
  subjectName: string;
  studentFullName: string;
  groupName: string;
  teacherFullName: string;
  organization: string;
  department: string;
  city: string;
  year: string;
  additionalInstructions: string;
};

type StoredDraft = {
  draftId: string;
  createdBy: string;
  sourceFilePath: string;
  sourceOriginalName: string;
  templateFilePath: string | null;
  templateOriginalName: string | null;
  metadata: MetadataDraft;
  sections: SectionDraft[];
  references: string[];
  analysis: {
    wordCount: number;
    estimatedPages: number;
    detectedSections: string[];
    missingSections: string[];
    sourceFormat: string;
    recommendations: string[];
    extractionWarnings: string[];
  };
};

async function ensureGeneratorDirectories() {
  await fs.mkdir(draftsRoot, { recursive: true });
  await fs.mkdir(generatedRoot, { recursive: true });
}

async function getUserProfile(userId: string) {
  return prisma.user.findUnique({
    where: {
      id: userId
    },
    select: {
      id: true,
      fullName: true,
      group: {
        select: {
          name: true
        }
      }
    }
  });
}

async function readDraft(draftId: string) {
  const filePath = path.join(draftsRoot, draftId, "draft.json");
  const raw = await fs.readFile(filePath, "utf8").catch(() => null);

  if (!raw) {
    throw new AppError(StatusCodes.NOT_FOUND, "Черновик генерации не найден");
  }

  return JSON.parse(raw) as StoredDraft;
}

async function writeDraft(draft: StoredDraft) {
  const draftDirectory = path.join(draftsRoot, draft.draftId);
  await fs.mkdir(draftDirectory, { recursive: true });
  await fs.writeFile(
    path.join(draftDirectory, "draft.json"),
    JSON.stringify(draft, null, 2),
    "utf8"
  );
}

export async function analyzeGostDraft(input: AnalyzeInput, currentUser: CurrentUser) {
  await ensureGeneratorDirectories();

  const extracted = await extractDocumentFile(input.sourceFilePath);
  const sectionsInfo = detectDocumentSections(extracted.text);
  const userProfile = await getUserProfile(currentUser.id);
  const templateMode = getTemplateMode(input.templateFilePath);
  const normalizedText = extracted.text.trim();

  if (
    extracted.format === "pdf" &&
    extracted.wordCount < 80 &&
    extracted.extractionWarnings.some((warning) => warning.includes("сложную кодировку"))
  ) {
    throw new AppError(
      StatusCodes.UNPROCESSABLE_ENTITY,
      "Этот PDF не удалось нормально разобрать. Лучше загрузите DOCX или PDF с распознанным текстовым слоем."
    );
  }

  const references = extractReferences(normalizedText);
  const sections = inferSectionsFromText(normalizedText, sectionsInfo.detected);
  const reportTitle = inferTitle(input.sourceOriginalName, normalizedText);
  const draftId = crypto.randomUUID();

  const draft: StoredDraft = {
    draftId,
    createdBy: currentUser.id,
    sourceFilePath: input.sourceFilePath,
    sourceOriginalName: input.sourceOriginalName,
    templateFilePath: input.templateFilePath ?? null,
    templateOriginalName: input.templateOriginalName ?? null,
    metadata: {
      reportTitle,
      workType: "ОТЧЕТ",
      subjectName: "Дисциплина по выбору",
      studentFullName: userProfile?.fullName ?? "Студент",
      groupName: userProfile?.group?.name ?? "Группа не указана",
      teacherFullName: "Преподаватель",
      organization: "Университет ДПО",
      department: "Кафедра цифровых образовательных решений",
      city: "Москва",
      year: String(new Date().getFullYear()),
      additionalInstructions: ""
    },
    sections,
    references,
    analysis: {
      wordCount: extracted.wordCount,
      estimatedPages: extracted.estimatedPages,
      detectedSections: sectionsInfo.detected,
      missingSections: sectionsInfo.missing,
      sourceFormat: extracted.format,
      extractionWarnings: extracted.extractionWarnings,
      recommendations: [
        templateMode.note,
        references.length
          ? `Из исходника автоматически извлечено ${references.length} потенциальных источников.`
          : "Проверьте и при необходимости дополните список литературы вручную.",
        extracted.wordCount < 1500
          ? "Объем исходника пока небольшой: генератор соберет структуру, но итоговый текст лучше дополнить деталями."
          : "Объем исходника достаточный для автоматической сборки черновика по ГОСТ."
      ]
    }
  };

  await writeDraft(draft);

  return {
    draftId: draft.draftId,
    metadata: draft.metadata,
    sections: draft.sections,
    references: draft.references,
    analysis: {
      ...draft.analysis,
      templateMode: templateMode.mode,
      templateApplied: templateMode.templateApplied,
      templateFileName: input.templateOriginalName ?? null
    }
  };
}

export async function generateGostDocument(
  input: {
    draftId: string;
    metadata: MetadataDraft;
    sections: SectionDraft[];
    references: string[];
  },
  currentUser: CurrentUser
) {
  await ensureGeneratorDirectories();
  const draft = await readDraft(input.draftId);

  if (draft.createdBy !== currentUser.id && currentUser.role !== "ADMIN") {
    throw new AppError(StatusCodes.FORBIDDEN, "Нет доступа к этому черновику генерации");
  }

  const draftDirectory = path.join(draftsRoot, input.draftId);
  const outputFileName = `${Date.now()}-${safeSlug(input.metadata.reportTitle)}.docx`;
  const outputFilePath = path.join(generatedRoot, outputFileName);
  const payloadPath = path.join(draftDirectory, "payload.json");

  await fs.writeFile(
    payloadPath,
    JSON.stringify(
      {
        metadata: input.metadata,
        sections: input.sections,
        references: input.references,
        templatePath:
          draft.templateFilePath && draft.templateFilePath.toLowerCase().endsWith(".docx")
            ? draft.templateFilePath
            : DEFAULT_TEMPLATE,
        useTemplateProfile: Boolean(
          draft.templateFilePath && draft.templateFilePath.toLowerCase().endsWith(".docx")
        )
      },
      null,
      2
    ),
    "utf8"
  );

  const { stdout, stderr } = await execFileAsync(PYTHON_BIN, [PYTHON_SCRIPT, payloadPath, outputFilePath], {
    cwd: resolveApiPath(),
    maxBuffer: 1024 * 1024 * 8
  }).catch((error: Error & { stdout?: string; stderr?: string }) => {
    throw new AppError(
      StatusCodes.INTERNAL_SERVER_ERROR,
      "Не удалось сгенерировать DOCX по ГОСТ",
      {
        stdout: error.stdout ?? "",
        stderr: error.stderr ?? "",
        reason: error.message
      }
    );
  });

  const result = stdout ? JSON.parse(stdout) : null;

  return {
    fileUrl: `/uploads/gost/generated/${outputFileName}`,
    fileName: outputFileName,
    profile: result?.profile ?? null,
    summary: {
      wordCount: draft.analysis.wordCount,
      estimatedPages: draft.analysis.estimatedPages,
      sectionsCount: input.sections.length,
      referencesCount: input.references.length
    },
    notes: stderr?.trim() ? [stderr.trim()] : []
  };
}
