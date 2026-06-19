"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  BrainCircuit,
  Download,
  FileBadge2,
  FileCheck2,
  FileUp,
  FileText,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  WandSparkles
} from "lucide-react";
import { toast } from "sonner";

import { EmptyState } from "@/components/common/empty-state";
import { ErrorState } from "@/components/common/error-state";
import { PageHeader } from "@/components/common/page-header";
import { PageLoader } from "@/components/common/page-loader";
import { StatsCard } from "@/components/dashboard/stats-card";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { api, getAssetUrl } from "@/lib/api";
import { cn } from "@/lib/utils";
import type { GostGenerationResult, GostGeneratorDraft, GostGeneratorMetadata, GostGeneratorSection } from "@/types";

function parseReferences(value: string) {
  return Array.from(
    new Set(
      value
        .split(/\n+/)
        .map((item) => item.trim())
        .filter(Boolean)
    )
  );
}

function countWords(value: string) {
  return value
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

function buildSnippet(value: string) {
  const normalized = value.replace(/\s+/g, " ").trim();

  if (!normalized) {
    return "Пока пусто";
  }

  return normalized.length > 120 ? `${normalized.slice(0, 120)}...` : normalized;
}

function normalizeMetadata(
  value: GostGeneratorMetadata,
  fallback: GostGeneratorMetadata
): GostGeneratorMetadata {
  return {
    reportTitle: value.reportTitle.trim() || fallback.reportTitle,
    workType: value.workType.trim() || fallback.workType,
    subjectName: value.subjectName.trim() || fallback.subjectName,
    studentFullName: value.studentFullName.trim() || fallback.studentFullName,
    groupName: value.groupName.trim() || fallback.groupName,
    teacherFullName: value.teacherFullName.trim() || fallback.teacherFullName || "Преподаватель",
    organization: value.organization.trim() || fallback.organization,
    department: value.department.trim() || fallback.department,
    city: value.city.trim() || fallback.city,
    year: value.year.trim() || fallback.year,
    additionalInstructions: value.additionalInstructions.trim()
  };
}

const templateModeLabels = {
  default: "Встроенный ГОСТ-профиль",
  "custom-docx": "Пользовательский DOCX-шаблон",
  "reference-only": "PDF-референс + встроенный ГОСТ"
} as const;

export default function GostGeneratorPage() {
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [templateFile, setTemplateFile] = useState<File | null>(null);
  const [draft, setDraft] = useState<GostGeneratorDraft | null>(null);
  const [metadata, setMetadata] = useState<GostGeneratorMetadata | null>(null);
  const [sections, setSections] = useState<GostGeneratorSection[]>([]);
  const [activeSectionId, setActiveSectionId] = useState<string | null>(null);
  const [referencesText, setReferencesText] = useState("");
  const [result, setResult] = useState<GostGenerationResult | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const analysisStats = useMemo(() => {
    if (!draft) {
      return null;
    }

    return [
      { accent: "#123A72", label: "Слов в исходнике", value: draft.analysis.wordCount },
      { accent: "#2158A8", label: "Оценка страниц", value: draft.analysis.estimatedPages },
      { accent: "#3F7E6B", label: "Найдено разделов", value: draft.analysis.detectedSections.length },
      { accent: "#D1A72A", label: "Требуют проверки", value: draft.analysis.missingSections.length }
    ];
  }, [draft]);

  const handleAnalyze = async () => {
    if (!sourceFile) {
      toast.error("Сначала приложите исходный документ");
      return;
    }

    setAnalyzing(true);
    setError(null);
    setResult(null);

    try {
      const formData = new FormData();
      formData.append("sourceFile", sourceFile);

      if (templateFile) {
        formData.append("templateFile", templateFile);
      }

      const response = await api.post<GostGeneratorDraft>("/gost-generator/analyze", formData);
      setDraft(response);
      setMetadata(response.metadata);
      setSections(response.sections);
      setActiveSectionId(response.sections[0]?.id ?? null);
      setReferencesText(response.references.join("\n"));
      toast.success("Черновик ГОСТ-отчета подготовлен");
    } catch (requestError) {
      const message =
        requestError instanceof Error ? requestError.message : "Не удалось проанализировать исходник";
      setError(message);
      toast.error(message);
    } finally {
      setAnalyzing(false);
    }
  };

  const handleGenerate = async () => {
    if (!draft || !metadata) {
      toast.error("Сначала подготовьте черновик");
      return;
    }

    const nextMetadata = normalizeMetadata(metadata, draft.metadata);
    const normalizedSections = sections.map((section) => ({
      ...section,
      title: section.title.trim(),
      content: section.content.trim()
    }));

    const invalidRequired = normalizedSections.some(
      (section) => section.required && (!section.title || !section.content)
    );
    const nextSections = normalizedSections.filter((section) => section.title && section.content);

    if (!nextSections.length) {
      toast.error("Добавьте хотя бы один непустой раздел для генерации");
      return;
    }

    if (invalidRequired) {
      toast.error("Проверьте обязательные разделы: в них не должно быть пустого текста");
      return;
    }

    setGenerating(true);
    setError(null);
    setMetadata(nextMetadata);
    setSections(nextSections);

    try {
      const response = await api.post<GostGenerationResult>("/gost-generator/generate", {
        draftId: draft.draftId,
        metadata: nextMetadata,
        sections: nextSections,
        references: parseReferences(referencesText)
      });
      setResult(response);
      toast.success("ГОСТ-отчет сгенерирован");
    } catch (requestError) {
      const message =
        requestError instanceof Error ? requestError.message : "Не удалось сгенерировать DOCX";
      setError(message);
      toast.error(message);
    } finally {
      setGenerating(false);
    }
  };

  const updateMetadata = (field: keyof GostGeneratorMetadata, value: string) => {
    setMetadata((current) => (current ? { ...current, [field]: value } : current));
  };

  const effectiveActiveSectionId = useMemo(() => {
    if (!sections.length) {
      return null;
    }

    if (activeSectionId && sections.some((section) => section.id === activeSectionId)) {
      return activeSectionId;
    }

    return sections[0]?.id ?? null;
  }, [activeSectionId, sections]);

  const activeSection = useMemo(
    () => sections.find((section) => section.id === effectiveActiveSectionId) ?? null,
    [effectiveActiveSectionId, sections]
  );

  const sectionProgress = useMemo(() => {
    const required = sections.filter((section) => section.required);
    const ready = required.filter((section) => section.title.trim() && section.content.trim()).length;

    return {
      ready,
      total: required.length
    };
  }, [sections]);

  const sectionDraftMap = useMemo(() => {
    return new Map((draft?.sections ?? []).map((section) => [section.id, section]));
  }, [draft]);

  const updateSection = (sectionId: string, value: string) => {
    setSections((current) =>
      current.map((section) => (section.id === sectionId ? { ...section, content: value } : section))
    );
  };

  const updateSectionTitle = (sectionId: string, value: string) => {
    setSections((current) =>
      current.map((section) => (section.id === sectionId ? { ...section, title: value } : section))
    );
  };

  const addCustomSection = () => {
    const nextId = `custom-${crypto.randomUUID()}`;
    setSections((current) => [
      ...current,
      {
        id: nextId,
        title: `ДОПОЛНИТЕЛЬНЫЙ РАЗДЕЛ ${current.length + 1}`,
        content: "",
        required: false
      }
    ]);
    setActiveSectionId(nextId);
  };

  const removeSection = (sectionId: string) => {
    const next = sections.filter((section) => section.id !== sectionId);
    setSections(next);

    if (effectiveActiveSectionId === sectionId) {
      setActiveSectionId(next[0]?.id ?? null);
    }
  };

  const resetSectionToDraft = (sectionId: string) => {
    const original = sectionDraftMap.get(sectionId);

    if (!original) {
      return;
    }

    setSections((current) =>
      current.map((section) =>
        section.id === sectionId
          ? { ...section, title: original.title, content: original.content }
          : section
      )
    );
    toast.success("Раздел возвращён к версии из черновика");
  };

  const clearSectionContent = (sectionId: string) => {
    setSections((current) =>
      current.map((section) =>
        section.id === sectionId ? { ...section, content: "" } : section
      )
    );
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Автогенерация отчётов по ГОСТ"
        description="Подготовка отчёта по шаблону ГОСТ."
        action={
          <Link href="/reports">
            <Button variant="secondary">
              <FileBadge2 className="h-4 w-4" />
              К моим отчётам
            </Button>
          </Link>
        }
      />

      <div className="grid gap-4 xl:grid-cols-[0.92fr_1.08fr]">
        <Card className="space-y-5">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent text-secondary">
              <WandSparkles className="h-6 w-6" />
            </div>
            <div>
              <CardTitle>Мастер подготовки</CardTitle>
              <CardDescription>
                Система разберёт файл и соберёт готовый DOCX.
              </CardDescription>
            </div>
          </div>

          <div className="grid gap-4">
            <div className="rounded-[24px] border border-border bg-muted/40 p-4">
              <p className="text-sm font-semibold text-navy">1. Исходный документ</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Поддерживаются `PDF`, `DOCX`, `ZIP`, `TXT`, `MD`. Лучше всего работает с отчётом, где уже есть текст и заголовки.
              </p>
              <Input
                className="mt-4"
                type="file"
                accept=".pdf,.docx,.zip,.txt,.md"
                onChange={(event) => setSourceFile(event.target.files?.[0] ?? null)}
              />
              {sourceFile ? (
                <p className="mt-3 text-sm text-navy">Выбрано: {sourceFile.name}</p>
              ) : null}
            </div>

            <div className="rounded-[24px] border border-border bg-muted/40 p-4">
              <p className="text-sm font-semibold text-navy">2. Шаблон или пример ГОСТ</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Для адаптивного переноса шрифтов, полей и базового оформления лучше загрузить `DOCX`. `PDF` можно приложить как справочный пример.
              </p>
              <Input
                className="mt-4"
                type="file"
                accept=".docx,.pdf"
                onChange={(event) => setTemplateFile(event.target.files?.[0] ?? null)}
              />
              {templateFile ? (
                <p className="mt-3 text-sm text-navy">Шаблон: {templateFile.name}</p>
              ) : (
                <p className="mt-3 text-sm text-muted-foreground">
                  Если шаблона нет, будет использован встроенный ГОСТ-профиль.
                </p>
              )}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-[22px] border border-border bg-card/70 px-4 py-4">
              <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Разбор</p>
              <p className="mt-2 text-sm text-navy">AI и rule-based анализ содержания</p>
            </div>
            <div className="rounded-[22px] border border-border bg-card/70 px-4 py-4">
              <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">ГОСТ</p>
              <p className="mt-2 text-sm text-navy">Поля, шрифты, интервалы и титульный лист</p>
            </div>
            <div className="rounded-[22px] border border-border bg-card/70 px-4 py-4">
              <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Результат</p>
              <p className="mt-2 text-sm text-navy">Готовый DOCX для загрузки и доработки</p>
            </div>
          </div>

          <Button className="w-full" disabled={analyzing} onClick={handleAnalyze}>
            <FileUp className="h-4 w-4" />
            {analyzing ? "Разбираем документ..." : "Подготовить черновик по ГОСТ"}
          </Button>
        </Card>

        <Card className="space-y-5">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-navy/5 text-navy">
              <BrainCircuit className="h-6 w-6" />
            </div>
            <div>
              <CardTitle>Что получится</CardTitle>
              <CardDescription>
                После анализа вы получите редактируемую структуру, которую можно быстро поправить перед генерацией DOCX.
              </CardDescription>
            </div>
          </div>

          {error && !draft ? (
            <ErrorState
              title="Не удалось подготовить черновик"
              description={error}
              onRetry={() => void handleAnalyze()}
              hints={["Проверьте формат исходника и повторите попытку."]}
            />
          ) : null}

          {!draft && !analyzing ? (
            <EmptyState
              title="Черновик ещё не собран"
              description="Загрузите исходник, чтобы собрать структуру и финальный DOCX."
            />
          ) : null}

          {analyzing ? <PageLoader label="Извлекаем текст, собираем структуру и применяем ГОСТ-профиль..." /> : null}

          {draft ? (
            <div className="space-y-5">
              {analysisStats ? (
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                  {analysisStats.map((card) => (
                    <StatsCard
                      key={card.label}
                      accent={card.accent}
                      label={card.label}
                      value={card.value}
                    />
                  ))}
                </div>
              ) : null}

              {draft.analysis.extractionWarnings.length ? (
                <div className="rounded-[24px] border border-amber-200 bg-amber-50/80 p-4">
                  <p className="font-semibold text-amber-900">Что стоит учесть по исходнику</p>
                  <div className="mt-3 space-y-2 text-sm text-amber-800">
                    {draft.analysis.extractionWarnings.map((warning) => (
                      <p key={warning}>{warning}</p>
                    ))}
                  </div>
                </div>
              ) : null}

              <div className="grid gap-4 xl:grid-cols-[1fr_0.95fr]">
                <div className="rounded-[24px] border border-border bg-muted/40 p-4">
                  <p className="font-semibold text-navy">Анализ структуры</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <span className="rounded-full bg-navy/5 px-3 py-1 text-xs font-semibold text-navy">
                      Формат исходника: {draft.analysis.sourceFormat.toUpperCase()}
                    </span>
                    <span className="rounded-full bg-accent px-3 py-1 text-xs font-semibold text-secondary">
                      {templateModeLabels[draft.analysis.templateMode]}
                    </span>
                    {draft.analysis.templateFileName ? (
                      <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-700">
                        Шаблон: {draft.analysis.templateFileName}
                      </span>
                    ) : null}
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {draft.analysis.detectedSections.map((section) => (
                      <span
                        className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-700"
                        key={section}
                      >
                        {section}
                      </span>
                    ))}
                    {!draft.analysis.detectedSections.length ? (
                      <span className="text-sm text-muted-foreground">Заголовки в явном виде не найдены.</span>
                    ) : null}
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {draft.analysis.missingSections.map((section) => (
                      <span
                        className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-700"
                        key={section}
                      >
                        Проверить: {section}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="rounded-[24px] border border-border bg-muted/40 p-4">
                  <p className="font-semibold text-navy">Рекомендации генератора</p>
                  <div className="mt-4 space-y-3">
                    {draft.analysis.recommendations.map((item) => (
                      <div className="flex items-start gap-2 text-sm text-muted-foreground" key={item}>
                        <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-secondary" />
                        <span>{item}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <Card className="space-y-4 border border-border bg-card/60 p-5">
                <div>
                  <CardTitle>Метаданные титульного листа</CardTitle>
                  <CardDescription>
                    Проверьте базовые поля. Они попадут на титульный лист и в структуру документа.
                  </CardDescription>
                </div>

                {metadata ? (
                  <div className="grid gap-4 md:grid-cols-2">
                    <Input value={metadata.reportTitle} onChange={(event) => updateMetadata("reportTitle", event.target.value)} placeholder="Название отчёта" />
                    <Input value={metadata.workType} onChange={(event) => updateMetadata("workType", event.target.value)} placeholder="Тип работы" />
                    <Input value={metadata.subjectName} onChange={(event) => updateMetadata("subjectName", event.target.value)} placeholder="Дисциплина" />
                    <Input value={metadata.studentFullName} onChange={(event) => updateMetadata("studentFullName", event.target.value)} placeholder="ФИО студента" />
                    <Input value={metadata.groupName} onChange={(event) => updateMetadata("groupName", event.target.value)} placeholder="Группа" />
                    <Input value={metadata.teacherFullName} onChange={(event) => updateMetadata("teacherFullName", event.target.value)} placeholder="Преподаватель" />
                    <Input value={metadata.organization} onChange={(event) => updateMetadata("organization", event.target.value)} placeholder="Организация" />
                    <Input value={metadata.department} onChange={(event) => updateMetadata("department", event.target.value)} placeholder="Кафедра/подразделение" />
                    <Input value={metadata.city} onChange={(event) => updateMetadata("city", event.target.value)} placeholder="Город" />
                    <Input value={metadata.year} onChange={(event) => updateMetadata("year", event.target.value)} placeholder="Год" />
                    <div className="md:col-span-2">
                      <Textarea
                        value={metadata.additionalInstructions}
                        onChange={(event) => updateMetadata("additionalInstructions", event.target.value)}
                        placeholder="Дополнительные указания: что обязательно усилить, что оставить в приложении и т.д."
                        rows={3}
                      />
                    </div>
                  </div>
                ) : null}
              </Card>

              <Card className="space-y-4 border border-border bg-card/60 p-5">
                <div>
                  <CardTitle>Разделы будущего отчёта</CardTitle>
                  <CardDescription>
                    Выберите секцию, быстро отредактируйте её и вернитесь к исходному черновику одним нажатием.
                  </CardDescription>
                </div>

                <div className="grid gap-4 xl:grid-cols-[0.42fr_0.58fr]">
                  <div className="space-y-3 rounded-[24px] border border-border bg-muted/30 p-3">
                    <div className="flex items-center justify-between gap-3 rounded-[18px] border border-border/80 bg-background/80 px-4 py-3">
                      <div>
                        <p className="text-sm font-semibold text-navy">Готовность структуры</p>
                        <p className="text-xs text-muted-foreground">
                          Обязательные секции: {sectionProgress.ready}/{sectionProgress.total}
                        </p>
                      </div>
                      <Button onClick={addCustomSection} type="button" variant="secondary">
                        <Plus className="h-4 w-4" />
                        Раздел
                      </Button>
                    </div>

                    <div className="space-y-2">
                      {sections.map((section, index) => {
                        const isActive = section.id === effectiveActiveSectionId;
                        const words = countWords(section.content);
                        const isReady = Boolean(section.title.trim() && section.content.trim());

                        return (
                          <button
                            className={cn(
                              "w-full rounded-[20px] border px-4 py-4 text-left transition",
                              isActive
                                ? "border-secondary/20 bg-white shadow-soft"
                                : "border-border/70 bg-background/70 hover:border-secondary/20 hover:bg-white"
                            )}
                            key={section.id}
                            onClick={() => setActiveSectionId(section.id)}
                            type="button"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-navy">
                                  {index + 1}. {section.title}
                                </p>
                                <p className="mt-1 text-xs text-muted-foreground">
                                  {section.required ? "Обязательный раздел" : "Дополнительный раздел"}
                                </p>
                              </div>
                              <span
                                className={cn(
                                  "shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold",
                                  section.required ? "bg-accent text-secondary" : "bg-slate-100 text-slate-600"
                                )}
                              >
                                {section.required ? "Core" : "Optional"}
                              </span>
                            </div>

                            <p className="mt-3 line-clamp-3 text-sm text-slate-600">
                              {buildSnippet(section.content)}
                            </p>

                            <div className="mt-3 flex items-center justify-between gap-3 text-xs">
                              <span className="text-muted-foreground">{words} слов</span>
                              <span
                                className={cn(
                                  "rounded-full px-2.5 py-1 font-semibold",
                                  isReady ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"
                                )}
                              >
                                {isReady ? "Готов" : "Нужно заполнить"}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {activeSection ? (
                    <div className="rounded-[24px] border border-border bg-background/80 p-4">
                      <div className="flex flex-col gap-3 border-b border-border/80 pb-4 md:flex-row md:items-start md:justify-between">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <FileText className="h-4 w-4 text-secondary" />
                            <p className="text-sm font-semibold text-navy">{activeSection.title}</p>
                          </div>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {activeSection.required ? "Обязательная секция" : "Пользовательская секция"} • {countWords(activeSection.content)} слов
                          </p>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          {sectionDraftMap.has(activeSection.id) ? (
                            <Button
                              onClick={() => resetSectionToDraft(activeSection.id)}
                              type="button"
                              variant="secondary"
                            >
                              <RotateCcw className="h-4 w-4" />
                              Сбросить
                            </Button>
                          ) : null}
                          <Button
                            onClick={() => clearSectionContent(activeSection.id)}
                            type="button"
                            variant="secondary"
                          >
                            Очистить
                          </Button>
                          {!activeSection.required ? (
                            <Button
                              onClick={() => removeSection(activeSection.id)}
                              type="button"
                              variant="secondary"
                            >
                              <Trash2 className="h-4 w-4" />
                              Удалить
                            </Button>
                          ) : null}
                        </div>
                      </div>

                      <div className="mt-4 space-y-4">
                        <Input
                          value={activeSection.title}
                          onChange={(event) => updateSectionTitle(activeSection.id, event.target.value)}
                          placeholder="Заголовок раздела"
                        />
                        <Textarea
                          rows={16}
                          value={activeSection.content}
                          onChange={(event) => updateSection(activeSection.id, event.target.value)}
                        />
                        <p className="text-xs text-muted-foreground">
                          Редактируется только выбранная секция. Остальные остаются в списке слева.
                        </p>
                      </div>
                    </div>
                  ) : null}
                </div>
              </Card>

              <Card className="space-y-4 border border-border bg-card/60 p-5">
                <div>
                  <CardTitle>Список литературы</CardTitle>
                  <CardDescription>
                    Источники можно оставить как есть или дополнить вручную. Каждый источник — с новой строки.
                  </CardDescription>
                </div>
                <Textarea
                  rows={7}
                  value={referencesText}
                  onChange={(event) => setReferencesText(event.target.value)}
                  placeholder="1. ГОСТ ...\n2. Учебное пособие ...\n3. Сайт ..."
                />
              </Card>

              <div className="rounded-[28px] border border-secondary/10 bg-secondary/5 p-5">
                <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
                  <div>
                    <p className="text-lg font-semibold text-navy">Финальная генерация</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      После нажатия система соберёт готовый `.docx` с титульным листом, содержанием, разделами и списком источников.
                    </p>
                  </div>
                  <Button disabled={generating} onClick={handleGenerate}>
                    <WandSparkles className="h-4 w-4" />
                    {generating ? "Собираем DOCX..." : "Сгенерировать готовый отчёт"}
                  </Button>
                </div>
              </div>

              {result ? (
                <Card className="space-y-4 border border-emerald-200 bg-emerald-50/60 p-5">
                  <div className="flex items-start gap-3">
                    <FileCheck2 className="mt-0.5 h-6 w-6 text-emerald-600" />
                    <div>
                      <CardTitle>Отчёт готов</CardTitle>
                      <CardDescription>
                        Документ собран и готов к скачиванию. Его можно сразу загрузить в систему или доработать локально.
                      </CardDescription>
                    </div>
                  </div>

                  <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                    <StatsCard accent="#3F7E6B" label="Слов в основе" value={result.summary.wordCount} />
                    <StatsCard accent="#123A72" label="Оценка страниц" value={result.summary.estimatedPages} />
                    <StatsCard accent="#2158A8" label="Разделов" value={result.summary.sectionsCount} />
                    <StatsCard accent="#D1A72A" label="Источников" value={result.summary.referencesCount} />
                  </div>

                  {result.profile ? (
                    <div className="rounded-[22px] border border-emerald-200 bg-white/70 px-4 py-4 text-sm text-slate-600">
                      Профиль оформления: {result.profile.font_name}, {result.profile.font_size} pt, межстрочный интервал {result.profile.line_spacing}, поля {result.profile.margins.left}/{result.profile.margins.top}/{result.profile.margins.right}/{result.profile.margins.bottom} см.
                    </div>
                  ) : null}

                  <div className="flex flex-wrap gap-3">
                    <a href={getAssetUrl(result.fileUrl)} target="_blank" rel="noreferrer">
                      <Button>
                        <Download className="h-4 w-4" />
                        Скачать DOCX
                      </Button>
                    </a>
                    <Link
                      href={`/reports?upload=1&draftTitle=${encodeURIComponent(metadata?.reportTitle || "Новый отчёт по ГОСТ")}`}
                    >
                      <Button variant="secondary">
                        Открыть отправку отчёта
                      </Button>
                    </Link>
                  </div>
                </Card>
              ) : null}
            </div>
          ) : null}
        </Card>
      </div>
    </div>
  );
}
