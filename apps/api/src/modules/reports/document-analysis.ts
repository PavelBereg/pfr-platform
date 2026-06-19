import { execFile } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import zlib from "node:zlib";

import { resolveApiPath } from "../../common/utils/paths.js";

export type ExtractedDocument = {
  format: "pdf" | "docx" | "zip" | "text" | "unknown";
  text: string;
  wordCount: number;
  estimatedPages: number;
  entryNames: string[];
  extractionWarnings: string[];
};

const execFileAsync = promisify(execFile);
const PYTHON_BIN = process.env.PYTHON_BIN || "python3";
const PDF_EXTRACTION_SCRIPT = resolveApiPath("scripts", "extract_pdf_text.py");

type ZipEntry = {
  name: string;
  compressionMethod: number;
  compressedSize: number;
  uncompressedSize: number;
  localHeaderOffset: number;
};

const sectionPatterns: Array<{ label: string; patterns: RegExp[] }> = [
  { label: "Титульный лист", patterns: [/титульн/i, /университет/i, /кафедр/i] },
  { label: "Содержание", patterns: [/содержани/i, /оглавлени/i] },
  { label: "Введение", patterns: [/введени/i] },
  { label: "Цель и задачи", patterns: [/цель/i, /задач/i] },
  { label: "Аналитическая часть", patterns: [/анализ/i, /исследован/i, /теоретическ/i] },
  { label: "Практическая часть", patterns: [/практическ/i, /реализац/i, /разработан/i] },
  { label: "Выводы и заключение", patterns: [/вывод/i, /заключени/i, /итог/i] },
  { label: "Список литературы", patterns: [/литератур/i, /источник/i, /библиограф/i] },
  { label: "Приложения", patterns: [/приложени/i, /appendix/i] }
];

function stripControlCharacters(input: string) {
  return input.replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, " ");
}

function preserveReadableWhitespace(input: string) {
  return stripControlCharacters(input)
    .replace(/\u00A0/g, " ")
    .replace(/\r/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n[ \t]+/g, "\n")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function normalizeComparableText(input: string) {
  return stripControlCharacters(input)
    .toLowerCase()
    .replace(/[_*#`~|/\\()[\]{}<>+=^$%&!?;:,"'«»]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function tokenizeComparableText(input: string) {
  return normalizeComparableText(input)
    .split(" ")
    .map((token) => token.trim())
    .filter((token) => token.length >= 3);
}

function buildShingles(tokens: string[], size = 6) {
  const shingles = new Set<string>();

  if (tokens.length < size) {
    if (tokens.length) {
      shingles.add(tokens.join(" "));
    }

    return shingles;
  }

  for (let index = 0; index <= tokens.length - size; index += 1) {
    shingles.add(tokens.slice(index, index + size).join(" "));
  }

  return shingles;
}

function decodeXmlEntities(input: string) {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, "\"")
    .replace(/&apos;/g, "'");
}

function stripXml(xml: string) {
  return decodeXmlEntities(
    xml
      .replace(/<w:tab\/>/g, " ")
      .replace(/<w:br\/>/g, "\n")
      .replace(/<\/w:p>/g, "\n")
      .replace(/<[^>]+>/g, " ")
  );
}

function decodePdfEscapes(input: string) {
  return input
    .replace(/\\([\\()])/g, "$1")
    .replace(/\\n/g, "\n")
    .replace(/\\r/g, "\r")
    .replace(/\\t/g, "\t")
    .replace(/\\b/g, "\b")
    .replace(/\\f/g, "\f")
    .replace(/\\([0-7]{1,3})/g, (_match, octal: string) =>
      String.fromCharCode(Number.parseInt(octal, 8))
    );
}

function repairUtf8Mojibake(input: string) {
  if (!/[ÐÑ]/.test(input)) {
    return input;
  }

  const repaired = Buffer.from(input, "latin1").toString("utf8");
  const originalCyrillic = (input.match(/[А-Яа-яЁё]/g) ?? []).length;
  const repairedCyrillic = (repaired.match(/[А-Яа-яЁё]/g) ?? []).length;

  return repairedCyrillic > originalCyrillic ? repaired : input;
}

function scoreExtractedTextQuality(input: string) {
  const text = preserveReadableWhitespace(input);
  const letters = (text.match(/[A-Za-zА-Яа-яЁё]/g) ?? []).length;
  const replacementMarks = (text.match(/�/g) ?? []).length;
  const fontArtifacts = (
    text.match(/\b(?:Identity|Adobe|UCS|Times New Roman|Cambria Math|Arial)\b/gi) ?? []
  ).length;

  return letters - replacementMarks * 40 - fontArtifacts * 60;
}

function isTextLikelyGarbled(input: string) {
  const text = preserveReadableWhitespace(input);

  if (!text) {
    return true;
  }

  const letters = (text.match(/[A-Za-zА-Яа-яЁё]/g) ?? []).length;
  const replacementMarks = (text.match(/�/g) ?? []).length;
  const fontArtifacts = (
    text.match(/\b(?:Identity|Adobe|UCS|Times New Roman|Cambria Math|Arial)\b/gi) ?? []
  ).length;

  return replacementMarks > 10 || fontArtifacts >= 4 || (letters < 120 && text.length > 320);
}

function toUtf8String(buffer: Buffer) {
  return buffer.toString("utf8").replace(/\uFFFD/g, " ");
}

function findEndOfCentralDirectory(buffer: Buffer) {
  for (let index = buffer.length - 22; index >= 0; index -= 1) {
    if (buffer.readUInt32LE(index) === 0x06054b50) {
      return index;
    }
  }

  return -1;
}

function readZipEntries(buffer: Buffer): ZipEntry[] {
  const eocdOffset = findEndOfCentralDirectory(buffer);

  if (eocdOffset === -1) {
    return [];
  }

  const centralDirectoryOffset = buffer.readUInt32LE(eocdOffset + 16);
  const totalEntries = buffer.readUInt16LE(eocdOffset + 10);
  const entries: ZipEntry[] = [];
  let offset = centralDirectoryOffset;

  for (let index = 0; index < totalEntries; index += 1) {
    if (buffer.readUInt32LE(offset) !== 0x02014b50) {
      break;
    }

    const compressionMethod = buffer.readUInt16LE(offset + 10);
    const compressedSize = buffer.readUInt32LE(offset + 20);
    const uncompressedSize = buffer.readUInt32LE(offset + 24);
    const fileNameLength = buffer.readUInt16LE(offset + 28);
    const extraLength = buffer.readUInt16LE(offset + 30);
    const commentLength = buffer.readUInt16LE(offset + 32);
    const localHeaderOffset = buffer.readUInt32LE(offset + 42);
    const name = buffer.toString("utf8", offset + 46, offset + 46 + fileNameLength);

    entries.push({
      name,
      compressionMethod,
      compressedSize,
      uncompressedSize,
      localHeaderOffset
    });

    offset += 46 + fileNameLength + extraLength + commentLength;
  }

  return entries;
}

function extractZipEntryBuffer(buffer: Buffer, entry: ZipEntry) {
  const offset = entry.localHeaderOffset;

  if (buffer.readUInt32LE(offset) !== 0x04034b50) {
    throw new Error(`Invalid local ZIP header for entry "${entry.name}"`);
  }

  const fileNameLength = buffer.readUInt16LE(offset + 26);
  const extraLength = buffer.readUInt16LE(offset + 28);
  const dataOffset = offset + 30 + fileNameLength + extraLength;
  const compressedData = buffer.subarray(dataOffset, dataOffset + entry.compressedSize);

  if (entry.compressionMethod === 0) {
    return compressedData;
  }

  if (entry.compressionMethod === 8) {
    return zlib.inflateRawSync(compressedData);
  }

  throw new Error(`Unsupported ZIP compression method "${entry.compressionMethod}"`);
}

function extractTextFromPdfBuffer(buffer: Buffer) {
  const source = buffer.toString("latin1");
  const streams = Array.from(source.matchAll(/<<(.*?)>>\s*stream\r?\n([\s\S]*?)\r?\nendstream/gs));
  const chunks: string[] = [];

  for (const stream of streams) {
    const dictionary = stream[1] ?? "";
    const rawPayload = stream[2] ?? "";
    const rawBuffer = Buffer.from(rawPayload, "latin1");
    let decoded = rawPayload;

    if (/\/FlateDecode/.test(dictionary)) {
      try {
        decoded = zlib.inflateSync(rawBuffer).toString("latin1");
      } catch {
        try {
          decoded = zlib.inflateRawSync(rawBuffer).toString("latin1");
        } catch {
          decoded = rawPayload;
        }
      }
    }

    const textFragments = decoded.match(/\((?:\\.|[^\\)])*\)/g) ?? [];
    for (const fragment of textFragments) {
      chunks.push(decodePdfEscapes(fragment.slice(1, -1)));
    }
  }

  if (!chunks.length) {
    const directMatches = source.match(/\((?:\\.|[^\\)])*\)\s*Tj/g) ?? [];
    for (const fragment of directMatches) {
      const text = fragment.match(/\((?:\\.|[^\\)])*\)/)?.[0];
      if (text) {
        chunks.push(decodePdfEscapes(text.slice(1, -1)));
      }
    }
  }

  const estimatedPages =
    Number.parseInt(source.match(/\/Count\s+(\d+)/)?.[1] ?? "", 10) ||
    Math.max(1, (source.match(/\/Type\s*\/Page\b/g) ?? []).length);

  return {
    text: preserveReadableWhitespace(repairUtf8Mojibake(chunks.join("\n"))),
    estimatedPages
  };
}

function extractTextFromDocxBuffer(buffer: Buffer) {
  const entries = readZipEntries(buffer);
  const documentEntry = entries.find((entry) => entry.name === "word/document.xml");

  if (!documentEntry) {
    return { text: "", estimatedPages: 0, entryNames: entries.map((entry) => entry.name) };
  }

  const documentXml = toUtf8String(extractZipEntryBuffer(buffer, documentEntry));

  return {
    text: preserveReadableWhitespace(stripXml(documentXml)),
    estimatedPages: 0,
    entryNames: entries.map((entry) => entry.name)
  };
}

async function extractTextFromPdfWithPython(filePath: string) {
  const { stdout } = await execFileAsync(PYTHON_BIN, [PDF_EXTRACTION_SCRIPT, filePath], {
    maxBuffer: 1024 * 1024 * 8
  });

  const parsed = JSON.parse(stdout) as { text?: string; pageCount?: number };

  return {
    text: preserveReadableWhitespace(parsed.text ?? ""),
    estimatedPages: parsed.pageCount ?? 0
  };
}

function extractFromZipArchive(buffer: Buffer): ExtractedDocument {
  const entries = readZipEntries(buffer);
  const entryNames = entries.map((entry) => entry.name);
  const warnings: string[] = [];
  const candidate = entries.find((entry) => /\.(pdf|docx|txt|md)$/i.test(entry.name));

  if (candidate) {
    try {
      const nestedBuffer = extractZipEntryBuffer(buffer, candidate);
      const nested = extractDocumentBuffer(nestedBuffer, candidate.name);

      return {
        ...nested,
        format: "zip",
        entryNames,
        extractionWarnings: nested.extractionWarnings
      };
    } catch (error) {
      warnings.push(
        error instanceof Error
          ? `Не удалось проанализировать вложение "${candidate.name}": ${error.message}`
          : `Не удалось проанализировать вложение "${candidate.name}"`
      );
    }
  } else {
    warnings.push("В архиве не найдено текстовых, PDF или DOCX-файлов для анализа.");
  }

  return {
    format: "zip",
    text: entryNames.join(" "),
    wordCount: tokenizeComparableText(entryNames.join(" ")).length,
    estimatedPages: 0,
    entryNames,
    extractionWarnings: warnings
  };
}

export function extractDocumentBuffer(buffer: Buffer, fileName: string): ExtractedDocument {
  const extension = path.extname(fileName).replace(".", "").toLowerCase();

  if (extension === "pdf") {
    const result = extractTextFromPdfBuffer(buffer);
    return {
      format: "pdf",
      text: result.text,
      wordCount: tokenizeComparableText(result.text).length,
      estimatedPages: result.estimatedPages || Math.max(1, Math.ceil(result.text.length / 2600)),
      entryNames: [],
      extractionWarnings: result.text ? [] : ["Не удалось извлечь текст из PDF, анализ выполнен по метаданным."]
    };
  }

  if (extension === "docx") {
    const result = extractTextFromDocxBuffer(buffer);
    return {
      format: "docx",
      text: result.text,
      wordCount: tokenizeComparableText(result.text).length,
      estimatedPages: Math.max(1, Math.ceil(result.text.length / 2200)),
      entryNames: result.entryNames,
      extractionWarnings: result.text ? [] : ["В DOCX не найден основной текст документа."]
    };
  }

  if (extension === "zip") {
    return extractFromZipArchive(buffer);
  }

  if (["txt", "md", "rtf"].includes(extension)) {
    const text = toUtf8String(buffer);
    return {
      format: "text",
      text,
      wordCount: tokenizeComparableText(text).length,
      estimatedPages: Math.max(1, Math.ceil(text.length / 2200)),
      entryNames: [],
      extractionWarnings: []
    };
  }

  return {
    format: "unknown",
    text: "",
    wordCount: 0,
    estimatedPages: 0,
    entryNames: [],
    extractionWarnings: ["Формат файла не поддерживает автоматическое извлечение текста."]
  };
}

export async function extractDocumentFile(filePath: string) {
  if (path.extname(filePath).toLowerCase() === ".pdf") {
    const buffer = await fs.readFile(filePath);
    const fallback = extractDocumentBuffer(buffer, path.basename(filePath));
    const warnings = [...fallback.extractionWarnings];
    let bestText = fallback.text;
    let bestPages = fallback.estimatedPages;

    try {
      const enhanced = await extractTextFromPdfWithPython(filePath);
      const enhancedScore = scoreExtractedTextQuality(enhanced.text);
      const fallbackScore = scoreExtractedTextQuality(fallback.text);

      if (enhancedScore >= fallbackScore) {
        bestText = enhanced.text;
        bestPages = enhanced.estimatedPages || fallback.estimatedPages;
      }

      if (isTextLikelyGarbled(fallback.text) && !isTextLikelyGarbled(enhanced.text)) {
        warnings.push("PDF прочитан через расширенный режим извлечения текста.");
      }
    } catch {
      if (!warnings.length) {
        warnings.push("Расширенное извлечение текста из PDF недоступно, использован резервный разбор.");
      }
    }

    if (isTextLikelyGarbled(bestText)) {
      warnings.push(
        "PDF содержит сложную кодировку или некачественный текстовый слой. Для лучшего результата загрузите DOCX или PDF с распознанным текстом."
      );
    }

    return {
      format: "pdf",
      text: bestText,
      wordCount: tokenizeComparableText(bestText).length,
      estimatedPages: bestPages || Math.max(1, Math.ceil(bestText.length / 2600)),
      entryNames: [],
      extractionWarnings: Array.from(new Set(warnings))
    };
  }

  const buffer = await fs.readFile(filePath);
  return extractDocumentBuffer(buffer, path.basename(filePath));
}

export function detectDocumentSections(text: string) {
  const normalized = normalizeComparableText(text);
  const detected = sectionPatterns
    .filter((section) => section.patterns.some((pattern) => pattern.test(normalized)))
    .map((section) => section.label);
  const missing = sectionPatterns
    .map((section) => section.label)
    .filter((label) => !detected.includes(label));

  return {
    detected,
    missing
  };
}

export function measureRepeatedSentences(text: string) {
  const sentences = text
    .split(/[.!?]+/)
    .map((sentence) => normalizeComparableText(sentence))
    .filter((sentence) => sentence.length >= 16);

  if (!sentences.length) {
    return 0;
  }

  const counts = new Map<string, number>();
  for (const sentence of sentences) {
    counts.set(sentence, (counts.get(sentence) ?? 0) + 1);
  }

  const repeated = Array.from(counts.values()).reduce((sum, count) => sum + (count > 1 ? count : 0), 0);
  return Math.round((repeated / sentences.length) * 100);
}

export function compareTextsByShingles(sourceText: string, candidateText: string) {
  const sourceTokens = tokenizeComparableText(sourceText);
  const candidateTokens = tokenizeComparableText(candidateText);

  if (sourceTokens.length < 6 || candidateTokens.length < 6) {
    return 0;
  }

  const shingleSize = Math.max(
    3,
    Math.min(6, Math.floor(Math.min(sourceTokens.length, candidateTokens.length) / 2))
  );
  const sourceShingles = buildShingles(sourceTokens, shingleSize);
  const candidateShingles = buildShingles(candidateTokens, shingleSize);

  if (!sourceShingles.size || !candidateShingles.size) {
    return 0;
  }

  let overlap = 0;
  for (const shingle of sourceShingles) {
    if (candidateShingles.has(shingle)) {
      overlap += 1;
    }
  }

  const union = new Set([...sourceShingles, ...candidateShingles]).size;
  return union ? Math.round((overlap / union) * 100) : 0;
}
