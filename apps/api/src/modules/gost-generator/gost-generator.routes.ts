import fs from "node:fs";
import path from "node:path";
import type { Request, Response } from "express";
import { Router } from "express";
import multer from "multer";

import { AppError } from "../../common/errors/app-error.js";
import { requireAuth } from "../../common/middleware/auth.js";
import { resolveUploadPath } from "../../common/utils/paths.js";
import { validate } from "../../common/middleware/validate.js";
import { gostGeneratorDraftSchema } from "./gost-generator.schemas.js";
import { analyzeGostDraft, generateGostDocument } from "./gost-generator.service.js";

const incomingDirectory = resolveUploadPath("gost", "incoming");
fs.mkdirSync(incomingDirectory, { recursive: true });

const sourceExtensions = new Set([".pdf", ".docx", ".zip", ".txt", ".md"]);
const templateExtensions = new Set([".docx", ".pdf"]);

const storage = multer.diskStorage({
  destination: (_request, _file, callback) => {
    callback(null, incomingDirectory);
  },
  filename: (_request, file, callback) => {
    const extension = path.extname(file.originalname).toLowerCase();
    const safeBase =
      path
        .basename(file.originalname, extension)
        .replace(/[^a-zа-я0-9-_]+/gi, "-")
        .replace(/-+/g, "-")
        .slice(0, 80) || "file";
    callback(null, `${Date.now()}-${safeBase}${extension}`);
  }
});

function validateFileField(file: Express.Multer.File) {
  const extension = path.extname(file.originalname).toLowerCase();

  if (file.fieldname === "sourceFile" && !sourceExtensions.has(extension)) {
    return "Для исходника допустимы PDF, DOCX, ZIP, TXT или MD";
  }

  if (file.fieldname === "templateFile" && !templateExtensions.has(extension)) {
    return "Для ГОСТ-шаблона допустимы DOCX или PDF";
  }

  return null;
}

const upload = multer({
  storage,
  limits: {
    fileSize: 20 * 1024 * 1024
  },
  fileFilter: (_request, file, callback) => {
    const validationMessage = validateFileField(file as Express.Multer.File);

    if (validationMessage) {
      callback(new AppError(422, validationMessage));
      return;
    }

    callback(null, true);
  }
});

export const gostGeneratorRouter = Router();

gostGeneratorRouter.use(requireAuth);

function safeRemoveFile(filePath?: string) {
  if (!filePath) {
    return;
  }

  fs.rm(filePath, { force: true }, () => undefined);
}

function runGeneratorUpload(request: Request, response: Response) {
  return new Promise<void>((resolve, reject) => {
    upload.fields([
      { name: "sourceFile", maxCount: 1 },
      { name: "templateFile", maxCount: 1 }
    ])(request, response, (error) => {
      if (!error) {
        resolve();
        return;
      }

      if (error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE") {
        reject(new AppError(422, "Файл слишком большой. Максимальный размер — 20 МБ"));
        return;
      }

      reject(error);
    });
  });
}

gostGeneratorRouter.post("/analyze", async (request, response, next) => {
  try {
    await runGeneratorUpload(request, response);

    const files = request.files as Record<string, Express.Multer.File[]> | undefined;
    const sourceFile = files?.sourceFile?.[0];
    const templateFile = files?.templateFile?.[0];

    if (!sourceFile) {
      throw new AppError(422, "Нужно приложить исходный документ для генерации");
    }

    response.status(201).json(
      await analyzeGostDraft(
        {
          sourceFilePath: sourceFile.path,
          sourceOriginalName: sourceFile.originalname,
          templateFilePath: templateFile?.path,
          templateOriginalName: templateFile?.originalname
        },
        request.user!
      )
    );
  } catch (error) {
    const files = request.files as Record<string, Express.Multer.File[]> | undefined;
    safeRemoveFile(files?.sourceFile?.[0]?.path);
    safeRemoveFile(files?.templateFile?.[0]?.path);
    next(error);
  }
});

gostGeneratorRouter.post("/generate", validate(gostGeneratorDraftSchema), async (request, response, next) => {
  try {
    response.json(await generateGostDocument(request.body, request.user!));
  } catch (error) {
    next(error);
  }
});
