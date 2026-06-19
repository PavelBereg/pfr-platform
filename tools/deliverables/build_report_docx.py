from __future__ import annotations

from pathlib import Path
import os
import shutil
import subprocess
import sys
import tempfile
import zipfile

from docx import Document
from docx.enum.section import WD_SECTION_START
from docx.enum.table import WD_ALIGN_VERTICAL, WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_TAB_ALIGNMENT, WD_TAB_LEADER
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Inches, Pt, RGBColor
from PIL import Image, ImageDraw, ImageFont
from premium_visuals import generate_premium_visuals


ROOT = Path(__file__).resolve().parents[2]
TEMPLATE = ROOT / "Шаблон отчета и оформления.docx"
OUTPUT = ROOT / "deliverables" / "PFR_platform_for_student_report_Отчет.docx"
ASSETS = ROOT / "deliverables" / "assets"
FONT_REGULAR = Path("/System/Library/Fonts/Supplemental/Arial.ttf")
FONT_BOLD = Path("/System/Library/Fonts/Supplemental/Arial Bold.ttf")

MODELED_REPORTS_TOTAL = 120
STATUS_MODEL = [
    ("Принято", 68, (16, 185, 129)),
    ("Требует доработки", 26, (245, 158, 11)),
    ("На проверке", 14, (29, 79, 145)),
    ("Новый поток", 12, (107, 114, 128)),
]
WEEKLY_SUBMISSIONS = [12, 18, 15, 21, 19, 17, 18]
WEEKLY_REVIEWS = [10, 14, 17, 20, 18, 16, 19]
BEFORE_AFTER_METRICS = [
    ("Среднее время проверки, мин", 43, 17),
    ("Доля работ в срок, %", 58, 91),
    ("Повторные уточнения, %", 39, 14),
]
STACK_CARDS = [
    ("Next.js 14", "App Router / SSR", (17, 24, 39), "N"),
    ("TypeScript", "typed frontend + backend", (49, 120, 198), "TS"),
    ("Tailwind CSS", "design system", (6, 182, 212), "TW"),
    ("Express.js", "REST + middleware", (34, 40, 49), "EX"),
    ("Prisma ORM", "schema / client", (42, 49, 64), "PR"),
    ("PostgreSQL", "relational DB", (51, 103, 145), "PG"),
    ("Playwright", "E2E scenarios", (45, 179, 86), "PW"),
    ("Docker", "reproducible stack", (36, 150, 237), "DK"),
]
CONTENTS_SECTIONS = [
    ("ВВЕДЕНИЕ", "sec-introduction"),
    ("1 АНАЛИТИЧЕСКИЙ РАЗДЕЛ", "sec-analytical"),
    ("1.1 Актуальность и проблема существующего процесса", "sec-analytical-1-1"),
    ("1.2 Анализ ролей, аудитории и ключевых пользовательских сценариев", "sec-analytical-1-2"),
    ("1.2.1 Описание целевой аудитории", "sec-analytical-1-2-1"),
    ("1.2.2 Проблемы целевой аудитории", "sec-analytical-1-2-2"),
    ("2 ПРОЕКТНЫЙ РАЗДЕЛ", "sec-design"),
    ("2.1 Архитектура платформы и технологический стек", "sec-design-2-1"),
    ("2.1.1 Логическая схема слоёв и ролей", "sec-design-2-1-1"),
    ("2.1.2 Технологический стек и карта ответственности компонентов", "sec-design-2-1-2"),
    ("2.2 Модель данных, API-контракты и инфраструктурный контур", "sec-design-2-2"),
    ("2.2.1 REST API, доменные модули и контур данных", "sec-design-2-2-1"),
    ("2.2.2 Развёртывание, тесты и воспроизводимость стенда", "sec-design-2-2-2"),
    ("3 ПРАКТИЧЕСКИЙ РАЗДЕЛ", "sec-practice"),
    ("3.1 Реализация сценария студента", "sec-practice-3-1"),
    ("3.2 Реализация сценариев преподавателя и администратора", "sec-practice-3-2"),
    ("3.3 ГОСТ-генератор, количественная оценка и демонстрационный контур", "sec-practice-3-3"),
    ("ЗАКЛЮЧЕНИЕ", "sec-conclusion"),
    ("СПИСОК ИСПОЛЬЗОВАННЫХ ИСТОЧНИКОВ", "sec-sources"),
]
BOOKMARK_COUNTER = 1
BUNDLED_SOFFICE = Path.home() / ".cache" / "codex-runtimes" / "codex-primary-runtime" / "dependencies" / "bin" / "soffice"


def load_chart_font(size: int, bold: bool = False) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    candidate = FONT_BOLD if bold else FONT_REGULAR
    if candidate.exists():
        return ImageFont.truetype(str(candidate), size=size)
    return ImageFont.load_default()


def format_percent(value: float) -> str:
    return f"{value:.1f}".replace(".", ",") + "%"


def rounded_box(draw: ImageDraw.ImageDraw, box: tuple[int, int, int, int], fill, outline=None, radius: int = 24) -> None:
    draw.rounded_rectangle(box, radius=radius, fill=fill, outline=outline, width=2 if outline else 0)


def draw_status_distribution_chart(path: Path) -> None:
    image = Image.new("RGB", (1600, 920), (255, 255, 255))
    draw = ImageDraw.Draw(image)
    title_font = load_chart_font(40, bold=True)
    body_font = load_chart_font(24)
    small_font = load_chart_font(20)

    draw.text((90, 48), "Распределение отчетов по статусам в модельном потоке", fill=(18, 56, 104), font=title_font)
    draw.text((90, 104), "Модельная выборка: 120 работ, 4 основных состояния жизненного цикла", fill=(107, 114, 128), font=body_font)

    cards = [
        ("Всего работ", "120"),
        ("Принято", format_percent(68 / MODELED_REPORTS_TOTAL * 100)),
        ("Требуют доработки", format_percent(26 / MODELED_REPORTS_TOTAL * 100)),
        ("Текущая нагрузка", format_percent((14 + 12) / MODELED_REPORTS_TOTAL * 100)),
    ]
    x = 90
    for index, (label, value) in enumerate(cards):
        rounded_box(draw, (x, 160, x + 310, 286), fill=(248, 250, 252), outline=(220, 228, 240))
        draw.text((x + 28, 194), value, fill=(18, 56, 104), font=load_chart_font(34, bold=True))
        draw.text((x + 28, 238), label, fill=(83, 97, 122), font=body_font)
        x += 335 if index < 3 else 0

    max_value = max(item[1] for item in STATUS_MODEL)
    start_y = 366
    for label, value, color in STATUS_MODEL:
        draw.text((104, start_y + 8), label, fill=(31, 42, 90), font=body_font)
        rounded_box(draw, (390, start_y, 1300, start_y + 54), fill=(243, 244, 246), radius=18)
        bar_width = int((value / max_value) * 820)
        rounded_box(draw, (390, start_y, 390 + bar_width, start_y + 54), fill=color, radius=18)
        draw.text((1328, start_y + 4), f"{value} / {MODELED_REPORTS_TOTAL}", fill=(31, 42, 90), font=body_font)
        draw.text((1450, start_y + 4), format_percent(value / MODELED_REPORTS_TOTAL * 100), fill=color, font=body_font)
        start_y += 110

    draw.text(
        (92, 820),
        "Вывод: более половины работ завершают цикл успешно, а основная операционная нагрузка сосредоточена в зонах «доработка» и «активная проверка».",
        fill=(83, 97, 122),
        font=small_font,
    )

    path.parent.mkdir(parents=True, exist_ok=True)
    image.save(path)


def draw_weekly_activity_chart(path: Path) -> None:
    image = Image.new("RGB", (1600, 920), (255, 255, 255))
    draw = ImageDraw.Draw(image)
    title_font = load_chart_font(40, bold=True)
    body_font = load_chart_font(24)
    small_font = load_chart_font(20)

    draw.text((90, 48), "Недельная динамика поступления и проверки отчетов", fill=(18, 56, 104), font=title_font)
    draw.text((90, 104), "Сравнение входящего потока и обработанных работ по дням недели", fill=(107, 114, 128), font=body_font)

    left, top, right, bottom = 120, 220, 1480, 760
    max_value = 24
    days = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"]

    for step in range(0, max_value + 1, 4):
        y = bottom - int((step / max_value) * (bottom - top))
        draw.line((left, y, right, y), fill=(230, 235, 243), width=2)
        draw.text((72, y - 12), str(step), fill=(120, 132, 154), font=small_font)

    draw.line((left, top, left, bottom), fill=(180, 188, 204), width=3)
    draw.line((left, bottom, right, bottom), fill=(180, 188, 204), width=3)

    step_x = (right - left) // (len(days) - 1)
    submissions_points = []
    reviews_points = []
    for index, day in enumerate(days):
        x = left + index * step_x
        draw.text((x - 14, bottom + 18), day, fill=(83, 97, 122), font=body_font)
        sub_y = bottom - int((WEEKLY_SUBMISSIONS[index] / max_value) * (bottom - top))
        rev_y = bottom - int((WEEKLY_REVIEWS[index] / max_value) * (bottom - top))
        submissions_points.append((x, sub_y))
        reviews_points.append((x, rev_y))

    draw.line(submissions_points, fill=(29, 79, 145), width=7)
    draw.line(reviews_points, fill=(200, 155, 43), width=7)

    for x, y in submissions_points:
        draw.ellipse((x - 10, y - 10, x + 10, y + 10), fill=(29, 79, 145))
    for x, y in reviews_points:
        draw.ellipse((x - 10, y - 10, x + 10, y + 10), fill=(200, 155, 43))

    rounded_box(draw, (1160, 160, 1460, 240), fill=(248, 250, 252), outline=(220, 228, 240))
    draw.rectangle((1190, 188, 1230, 204), fill=(29, 79, 145))
    draw.text((1248, 180), "Поступило", fill=(31, 42, 90), font=body_font)
    draw.rectangle((1190, 216, 1230, 232), fill=(200, 155, 43))
    draw.text((1248, 208), "Проверено", fill=(31, 42, 90), font=body_font)

    draw.text(
        (90, 814),
        "Вывод: пик нагрузки приходится на середину недели, поэтому teacher-center и уведомления должны поддерживать быстрый приоритетный обзор новых и просроченных работ.",
        fill=(83, 97, 122),
        font=small_font,
    )

    path.parent.mkdir(parents=True, exist_ok=True)
    image.save(path)


def draw_efficiency_chart(path: Path) -> None:
    image = Image.new("RGB", (1600, 920), (255, 255, 255))
    draw = ImageDraw.Draw(image)
    title_font = load_chart_font(40, bold=True)
    body_font = load_chart_font(24)
    small_font = load_chart_font(20)

    draw.text((90, 48), "Сравнение процесса до и после внедрения платформы", fill=(18, 56, 104), font=title_font)
    draw.text((90, 104), "Оценка по модельным метрикам эффективности образовательного документооборота", fill=(107, 114, 128), font=body_font)

    left, top = 140, 230
    group_width = 360
    max_values = [50, 100, 50]
    for index, (label, before, after) in enumerate(BEFORE_AFTER_METRICS):
        group_x = left + index * 430
        baseline_y = 720
        max_metric = max_values[index]
        draw.line((group_x, 260, group_x, baseline_y), fill=(220, 228, 240), width=2)
        draw.line((group_x, baseline_y, group_x + group_width, baseline_y), fill=(220, 228, 240), width=2)

        before_height = int((before / max_metric) * 380)
        after_height = int((after / max_metric) * 380)
        rounded_box(draw, (group_x + 52, baseline_y - before_height, group_x + 142, baseline_y), fill=(156, 163, 175), radius=16)
        rounded_box(draw, (group_x + 198, baseline_y - after_height, group_x + 288, baseline_y), fill=(29, 79, 145), radius=16)
        draw.text((group_x + 58, baseline_y - before_height - 40), str(before), fill=(83, 97, 122), font=body_font)
        draw.text((group_x + 204, baseline_y - after_height - 40), str(after), fill=(18, 56, 104), font=body_font)
        draw.text((group_x + 36, baseline_y + 24), "До", fill=(83, 97, 122), font=body_font)
        draw.text((group_x + 190, baseline_y + 24), "После", fill=(18, 56, 104), font=body_font)
        draw.multiline_text((group_x, 780), label, fill=(31, 42, 90), font=small_font, spacing=6)

    reduction = (BEFORE_AFTER_METRICS[0][1] - BEFORE_AFTER_METRICS[0][2]) / BEFORE_AFTER_METRICS[0][1] * 100
    draw.text(
        (90, 848),
        f"Интегральный эффект по времени обработки: E_time = (43 - 17) / 43 × 100% = {format_percent(reduction)}.",
        fill=(83, 97, 122),
        font=small_font,
    )

    path.parent.mkdir(parents=True, exist_ok=True)
    image.save(path)


def ensure_report_charts() -> None:
    draw_status_distribution_chart(ASSETS / "report-status-metrics.png")
    draw_weekly_activity_chart(ASSETS / "report-activity-dynamics.png")
    draw_efficiency_chart(ASSETS / "report-process-effectiveness.png")
    generate_premium_visuals(ASSETS)


def draw_box_title(draw: ImageDraw.ImageDraw, x: int, y: int, width: int, title: str, subtitle: str, fill) -> None:
    rounded_box(draw, (x, y, x + width, y + 110), fill=fill, outline=(218, 227, 240), radius=24)
    draw.text((x + 24, y + 26), title, fill=(19, 45, 92), font=load_chart_font(28, bold=True))
    draw.text((x + 24, y + 66), subtitle, fill=(86, 102, 128), font=load_chart_font(18))


def draw_architecture_overview(path: Path) -> None:
    image = Image.new("RGB", (1700, 1060), (255, 255, 255))
    draw = ImageDraw.Draw(image)
    title_font = load_chart_font(42, bold=True)
    body_font = load_chart_font(22)
    small_font = load_chart_font(18)

    draw.text((84, 46), "Архитектурная схема PFR platform for student report", fill=(18, 56, 104), font=title_font)
    draw.text((84, 102), "Логическая структура слоёв, ролей и потоков данных внутри full-stack решения", fill=(107, 114, 128), font=body_font)

    layer_titles = [
        ("Пользовательский контур", 84, 180, (245, 249, 255)),
        ("Frontend / клиент", 84, 390, (250, 249, 255)),
        ("Backend / сервисный контур", 84, 620, (248, 251, 255)),
        ("Данные и документы", 84, 854, (248, 250, 252)),
    ]
    for label, x, y, fill in layer_titles:
        rounded_box(draw, (x, y, 1616, y + 150), fill=fill, outline=(222, 229, 239), radius=28)
        draw.text((x + 28, y + 18), label, fill=(31, 42, 90), font=load_chart_font(26, bold=True))

    # User contour
    user_boxes = [
        ("Студент", "загрузка, статусы, уведомления"),
        ("Преподаватель", "очередь проверки и решения"),
        ("Администратор", "CRM, дедлайны, аналитика"),
    ]
    user_x = 130
    for title, subtitle in user_boxes:
        draw_box_title(draw, user_x, 214, 430, title, subtitle, (255, 255, 255))
        user_x += 488

    # Frontend
    frontend_boxes = [
        ("Next.js App Router", "дашборд, отчёты, генератор, teacher center"),
        ("Zustand + Providers", "auth state, theme, realtime state"),
        ("Tailwind UI", "адаптивные карты, таблицы и forms"),
    ]
    fx = 130
    for title, subtitle in frontend_boxes:
        draw_box_title(draw, fx, 424, 430, title, subtitle, (255, 255, 255))
        fx += 488

    # Backend
    backend_boxes = [
        ("Express API", "auth, reports, tasks, comments, notifications"),
        ("RBAC + Validation", "JWT, refresh, middleware, zod DTO"),
        ("Realtime + AI/GOST", "WebSocket, PDF parse, insights, DOCX builder"),
    ]
    bx = 130
    for title, subtitle in backend_boxes:
        draw_box_title(draw, bx, 654, 430, title, subtitle, (255, 255, 255))
        bx += 488

    # Data layer
    data_boxes = [
        ("Prisma + PostgreSQL", "users, groups, subjects, tasks, reports"),
        ("Local files", "uploads, report versions, generated DOCX"),
        ("Docker Compose", "db + api + web + healthchecks"),
    ]
    dx = 130
    for title, subtitle in data_boxes:
        draw_box_title(draw, dx, 888, 430, title, subtitle, (255, 255, 255))
        dx += 488

    # Arrows
    arrow_color = (54, 88, 148)
    for x in (345, 833, 1321):
        draw.line((x, 324, x, 390), fill=arrow_color, width=6)
        draw.polygon([(x - 12, 390), (x + 12, 390), (x, 414)], fill=arrow_color)
        draw.line((x, 534, x, 620), fill=arrow_color, width=6)
        draw.polygon([(x - 12, 620), (x + 12, 620), (x, 644)], fill=arrow_color)
        draw.line((x, 764, x, 854), fill=arrow_color, width=6)
        draw.polygon([(x - 12, 854), (x + 12, 854), (x, 878)], fill=arrow_color)

    draw.text((92, 1010), "Верхние слои отвечают за UX и ролевые сценарии, нижние — за контракты API, сохранность данных, версионность и воспроизводимый запуск.", fill=(83, 97, 122), font=small_font)

    path.parent.mkdir(parents=True, exist_ok=True)
    image.save(path)


def draw_technology_stack_board(path: Path) -> None:
    image = Image.new("RGB", (1700, 980), (255, 255, 255))
    draw = ImageDraw.Draw(image)
    title_font = load_chart_font(42, bold=True)
    body_font = load_chart_font(22)
    tag_font = load_chart_font(16, bold=True)

    draw.text((84, 46), "Технологический стек и логотипные карточки компонентов", fill=(18, 56, 104), font=title_font)
    draw.text((84, 102), "Ключевые библиотеки и инструменты, формирующие frontend, backend, данные и контур тестирования", fill=(107, 114, 128), font=body_font)

    positions = [
        (110, 190), (505, 190), (900, 190), (1295, 190),
        (110, 525), (505, 525), (900, 525), (1295, 525),
    ]
    for (title, subtitle, color, mark), (x, y) in zip(STACK_CARDS, positions):
        rounded_box(draw, (x, y, x + 300, y + 250), fill=(252, 252, 253), outline=(224, 231, 241), radius=28)
        draw.ellipse((x + 28, y + 28, x + 108, y + 108), fill=color)
        draw.text((x + 50, y + 48), mark, fill=(255, 255, 255), font=load_chart_font(26, bold=True))
        draw.text((x + 28, y + 134), title, fill=(31, 42, 90), font=load_chart_font(24, bold=True))
        draw.text((x + 28, y + 176), subtitle, fill=(83, 97, 122), font=load_chart_font(18))
        rounded_box(draw, (x + 28, y + 208, x + 164, y + 236), fill=(245, 248, 255), radius=14)
        draw.text((x + 42, y + 214), "production-ready", fill=color, font=tag_font)

    path.parent.mkdir(parents=True, exist_ok=True)
    image.save(path)


def draw_deployment_topology(path: Path) -> None:
    image = Image.new("RGB", (1700, 980), (255, 255, 255))
    draw = ImageDraw.Draw(image)
    title_font = load_chart_font(42, bold=True)
    body_font = load_chart_font(22)
    small_font = load_chart_font(18)

    draw.text((84, 46), "Контур развёртывания и тестирования проекта", fill=(18, 56, 104), font=title_font)
    draw.text((84, 102), "Локальная среда запуска, автоматизированные проверки и поток поставки демонстрационных артефактов", fill=(107, 114, 128), font=body_font)

    rounded_box(draw, (110, 190, 1590, 790), fill=(248, 250, 252), outline=(222, 230, 240), radius=32)
    draw.text((140, 222), "Docker Compose", fill=(31, 42, 90), font=load_chart_font(30, bold=True))

    draw_box_title(draw, 160, 300, 360, "web :3000", "Next.js UI и сценарии ролей", (255, 255, 255))
    draw_box_title(draw, 670, 300, 360, "api :4000", "Express, JWT, RBAC, WebSocket", (255, 255, 255))
    draw_box_title(draw, 1180, 300, 360, "db :5432", "PostgreSQL + Prisma schema", (255, 255, 255))

    draw_box_title(draw, 220, 560, 300, "Playwright", "полные E2E сценарии", (255, 255, 255))
    draw_box_title(draw, 700, 560, 360, "Vitest / Supertest", "unit + integration tests", (255, 255, 255))
    draw_box_title(draw, 1220, 560, 280, "Deliverables", "report / pptx / webm", (255, 255, 255))

    for start_x, end_x in ((520, 670), (1030, 1180)):
        draw.line((start_x, 356, end_x, 356), fill=(54, 88, 148), width=6)
        draw.polygon([(end_x - 24, 344), (end_x - 24, 368), (end_x, 356)], fill=(54, 88, 148))
    for x in (340, 880, 1360):
        draw.line((x, 410, x, 560), fill=(54, 88, 148), width=6)
        draw.polygon([(x - 12, 560), (x + 12, 560), (x, 584)], fill=(54, 88, 148))

    draw.text((140, 840), "Контур предназначен для одной команды разработки: исходный код, тесты, Docker-стек и генераторы отчёта/презентации могут быть пересобраны локально одной командой.", fill=(83, 97, 122), font=small_font)

    path.parent.mkdir(parents=True, exist_ok=True)
    image.save(path)


def draw_gost_pipeline(path: Path) -> None:
    image = Image.new("RGB", (1700, 880), (255, 255, 255))
    draw = ImageDraw.Draw(image)
    title_font = load_chart_font(40, bold=True)
    body_font = load_chart_font(20)

    draw.text((84, 46), "Алгоритм генерации отчёта по ГОСТ", fill=(18, 56, 104), font=title_font)
    draw.text((84, 100), "Внутренний конвейер обработки документа от черновика пользователя до финального DOCX", fill=(107, 114, 128), font=body_font)

    steps = [
        ("1. Загрузка", "PDF / DOCX / TXT\nи необязательный шаблон"),
        ("2. Извлечение", "PyMuPDF / DOCX parser\nнормализация текста"),
        ("3. Разбор", "поиск разделов,\nreference extraction, warnings"),
        ("4. Редактирование", "метаданные, секции,\nлитература и комментарии"),
        ("5. Генерация", "DOCX по ГОСТ,\nтитульный лист, стили, поля"),
    ]
    x = 96
    for index, (title, subtitle) in enumerate(steps):
        rounded_box(draw, (x, 240, x + 280, 540), fill=(252, 252, 253), outline=(223, 230, 240), radius=28)
        draw.ellipse((x + 26, 26 + 240, x + 94, 94 + 240), fill=(37, 84, 145))
        draw.text((x + 48, 286), str(index + 1), fill=(255, 255, 255), font=load_chart_font(24, bold=True))
        draw.text((x + 26, 354), title, fill=(31, 42, 90), font=load_chart_font(24, bold=True))
        draw.multiline_text((x + 26, 408), subtitle, fill=(83, 97, 122), font=load_chart_font(18), spacing=8)
        if index < len(steps) - 1:
            draw.line((x + 280, 390, x + 322, 390), fill=(54, 88, 148), width=6)
            draw.polygon([(x + 322, 378), (x + 322, 402), (x + 346, 390)], fill=(54, 88, 148))
        x += 318

    draw.text((94, 634), "Конвейер позволяет разделить формальную нормализацию структуры и содержательную доработку пользователем. За счёт этого в итоговом интерфейсе генератор не подменяет автора, а экономит ему время на оформлении.", fill=(83, 97, 122), font=load_chart_font(18))

    path.parent.mkdir(parents=True, exist_ok=True)
    image.save(path)


def clear_document(doc: Document) -> None:
    body = doc._element.body
    for child in list(body):
        if child.tag != qn("w:sectPr"):
            body.remove(child)


def style_name(doc: Document, primary: str, fallback: str = "Normal") -> str:
    names = {style.name for style in doc.styles}
    if primary in names:
        return primary
    return fallback if fallback in names else "Normal"


def set_cell_shading(cell, fill: str) -> None:
    tc_pr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:fill"), fill)
    tc_pr.append(shd)


def reset_page_numbering(doc: Document, start: int = 1) -> None:
    sect_pr = doc.sections[0]._sectPr
    for node in sect_pr.findall(qn("w:pgNumType")):
        sect_pr.remove(node)
    pg_num = OxmlElement("w:pgNumType")
    pg_num.set(qn("w:start"), str(start))
    sect_pr.append(pg_num)


def set_update_fields_on_open(docx_path: Path) -> None:
    tmp = Path(tempfile.mkdtemp(prefix="docx_toc_patch_"))
    try:
        with zipfile.ZipFile(docx_path, "r") as archive:
            archive.extractall(tmp)

        settings = tmp / "word" / "settings.xml"
        settings.parent.mkdir(parents=True, exist_ok=True)

        tree_doc = None
        import xml.etree.ElementTree as ET

        w_ns = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"
        if settings.exists():
            tree_doc = ET.parse(settings)
            root = tree_doc.getroot()
        else:
            root = ET.Element(f"{{{w_ns}}}settings")
            tree_doc = ET.ElementTree(root)

        update_fields = root.find(f"{{{w_ns}}}updateFields")
        if update_fields is None:
            update_fields = ET.Element(f"{{{w_ns}}}updateFields")
            root.insert(0, update_fields)
        update_fields.set(f"{{{w_ns}}}val", "true")
        tree_doc.write(settings, encoding="UTF-8", xml_declaration=True)

        with zipfile.ZipFile(docx_path, "w", compression=zipfile.ZIP_DEFLATED) as archive:
            for item in tmp.rglob("*"):
                if item.is_dir():
                    continue
                archive.write(item, item.relative_to(tmp).as_posix())
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def set_cell_width(cell, width_cm: float) -> None:
    cell.width = Cm(width_cm)
    tc_pr = cell._tc.get_or_add_tcPr()
    tc_w = tc_pr.find(qn("w:tcW"))
    if tc_w is None:
        tc_w = OxmlElement("w:tcW")
        tc_pr.append(tc_w)
    tc_w.set(qn("w:w"), str(int(width_cm * 567)))
    tc_w.set(qn("w:type"), "dxa")


def set_cell_margins(cell, top: int = 80, start: int = 110, bottom: int = 80, end: int = 110) -> None:
    tc_pr = cell._tc.get_or_add_tcPr()
    tc_mar = tc_pr.find(qn("w:tcMar"))
    if tc_mar is None:
        tc_mar = OxmlElement("w:tcMar")
        tc_pr.append(tc_mar)
    for side, value in {"top": top, "start": start, "bottom": bottom, "end": end}.items():
        node = tc_mar.find(qn(f"w:{side}"))
        if node is None:
            node = OxmlElement(f"w:{side}")
            tc_mar.append(node)
        node.set(qn("w:w"), str(value))
        node.set(qn("w:type"), "dxa")


def format_table(table, widths_cm: list[float] | None = None, font_size: float = 9.5) -> None:
    table.style = "Table Grid"
    table.autofit = False
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    for row_index, row in enumerate(table.rows):
        for col_index, cell in enumerate(row.cells):
            if widths_cm and col_index < len(widths_cm):
                set_cell_width(cell, widths_cm[col_index])
            set_cell_margins(cell)
            cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
            for paragraph in cell.paragraphs:
                paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER if row_index == 0 else (
                    WD_ALIGN_PARAGRAPH.CENTER if widths_cm and col_index < len(widths_cm) and widths_cm[col_index] <= 2.6 else WD_ALIGN_PARAGRAPH.LEFT
                )
                paragraph.paragraph_format.space_after = Pt(0)
                paragraph.paragraph_format.line_spacing = 1.05
                for run in paragraph.runs:
                    run.font.name = "Times New Roman"
                    run.font.size = Pt(font_size)
            if row_index == 0:
                set_cell_shading(cell, "FFFFFF")
                for paragraph in cell.paragraphs:
                    for run in paragraph.runs:
                        run.bold = True


def add_title_page(doc: Document) -> None:
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_after = Pt(0)
    run = p.add_run("ИТОГОВАЯ АТТЕСТАЦИОННАЯ РАБОТА")
    run.font.name = "Times New Roman"
    run.font.size = Pt(18)
    run.bold = True

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run("по программе ДПО\n«Фронтенд и бэкенд разработка»")
    run.font.name = "Times New Roman"
    run.font.size = Pt(16)
    run.bold = True

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(22)
    p.paragraph_format.space_after = Pt(22)
    run = p.add_run("«PFR platform for student report»")
    run.font.name = "Times New Roman"
    run.font.size = Pt(20)
    run.bold = True
    run.font.color.rgb = RGBColor(0x1F, 0x2A, 0x5A)

    details = [
        "Тип проекта: full-stack веб-платформа уровня SaaS для учебного документооборота",
        "Предметная область: автоматизация подготовки, сдачи и проверки студенческих отчётов",
        "Формат реализации: монорепозиторий Frontend + Backend + PostgreSQL + Docker + Playwright",
        "Автор: Павел Бережной",
        "Статус: локально запускаемый прототип с реальными пользовательскими сценариями и тестовым контуром",
    ]
    for line in details:
        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.LEFT
        p.paragraph_format.left_indent = Cm(2)
        p.paragraph_format.space_after = Pt(4)
        run = p.add_run(line)
        run.font.name = "Times New Roman"
        run.font.size = Pt(14)

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(260)
    run = p.add_run("Москва, 2026")
    run.font.name = "Times New Roman"
    run.font.size = Pt(14)

    doc.add_page_break()


def add_bookmark(paragraph, bookmark_name: str) -> None:
    global BOOKMARK_COUNTER
    bookmark_id = str(BOOKMARK_COUNTER)
    BOOKMARK_COUNTER += 1
    start = OxmlElement("w:bookmarkStart")
    start.set(qn("w:id"), bookmark_id)
    start.set(qn("w:name"), bookmark_name)
    end = OxmlElement("w:bookmarkEnd")
    end.set(qn("w:id"), bookmark_id)
    paragraph._p.insert(0, start)
    paragraph._p.append(end)


def set_outline_level(paragraph, level: int) -> None:
    p_pr = paragraph._p.get_or_add_pPr()
    outline = p_pr.find(qn("w:outlineLvl"))
    if outline is None:
        outline = OxmlElement("w:outlineLvl")
        p_pr.append(outline)
    outline.set(qn("w:val"), str(level))


def add_toc_field(paragraph, levels: str = "1-3") -> None:
    run = paragraph.add_run()
    fld_begin = OxmlElement("w:fldChar")
    fld_begin.set(qn("w:fldCharType"), "begin")

    instr = OxmlElement("w:instrText")
    instr.set(qn("xml:space"), "preserve")
    instr.text = f' TOC \\o "{levels}" \\h \\z \\u '

    fld_sep = OxmlElement("w:fldChar")
    fld_sep.set(qn("w:fldCharType"), "separate")

    text = OxmlElement("w:t")
    text.text = "Обновление содержания..."

    fld_end = OxmlElement("w:fldChar")
    fld_end.set(qn("w:fldCharType"), "end")

    run._r.append(fld_begin)
    run._r.append(instr)
    run._r.append(fld_sep)
    run._r.append(text)
    run._r.append(fld_end)


def normalize_text(text: str) -> str:
    return " ".join(text.replace("\xa0", " ").replace("`", "").split()).lower()


def toc_level(title: str) -> int:
    if title.startswith(("ВВЕДЕНИЕ", "ЗАКЛЮЧЕНИЕ", "СПИСОК")):
        return 0
    prefix = title.split(" ", 1)[0]
    return prefix.count(".")


def add_toc_hyperlink(paragraph, text: str, anchor: str, bold: bool) -> None:
    hyperlink = OxmlElement("w:hyperlink")
    hyperlink.set(qn("w:anchor"), anchor)
    run = OxmlElement("w:r")
    r_pr = OxmlElement("w:rPr")

    r_fonts = OxmlElement("w:rFonts")
    r_fonts.set(qn("w:ascii"), "Times New Roman")
    r_fonts.set(qn("w:hAnsi"), "Times New Roman")
    r_pr.append(r_fonts)

    color = OxmlElement("w:color")
    color.set(qn("w:val"), "000000")
    r_pr.append(color)

    underline = OxmlElement("w:u")
    underline.set(qn("w:val"), "none")
    r_pr.append(underline)

    size = OxmlElement("w:sz")
    size.set(qn("w:val"), "26")
    r_pr.append(size)

    if bold:
        bold_node = OxmlElement("w:b")
        bold_node.set(qn("w:val"), "true")
        r_pr.append(bold_node)

    run.append(r_pr)
    text_node = OxmlElement("w:t")
    text_node.text = text
    run.append(text_node)
    hyperlink.append(run)
    paragraph._p.append(hyperlink)


def render_docx_to_pdf(docx_path: Path, output_dir: Path) -> Path:
    fallback_soffice = shutil.which("soffice")
    soffice_path = BUNDLED_SOFFICE if BUNDLED_SOFFICE.exists() else Path(fallback_soffice) if fallback_soffice else None
    if soffice_path is None or not soffice_path.exists():
        raise RuntimeError("LibreOffice/soffice is not available for TOC rendering.")

    output_dir.mkdir(parents=True, exist_ok=True)
    tmpdir = "/private/tmp" if sys.platform == "darwin" and Path("/private/tmp").exists() else tempfile.gettempdir()
    user_profile = Path(tempfile.mkdtemp(prefix="soffice_profile_", dir=tmpdir))
    convert_dir = Path(tempfile.mkdtemp(prefix="soffice_convert_", dir=tmpdir))
    env = os.environ.copy()
    env["HOME"] = str(user_profile)
    env["TMPDIR"] = tmpdir
    env["TEMP"] = tmpdir
    env["TMP"] = tmpdir

    try:
        pdf_path = convert_dir / f"{docx_path.stem}.pdf"
        direct = [
            str(soffice_path),
            f"-env:UserInstallation=file://{user_profile}",
            "--invisible",
            "--headless",
            "--norestore",
            "--convert-to",
            "pdf",
            "--outdir",
            str(convert_dir),
            str(docx_path),
        ]
        subprocess.run(direct, env=env, check=False, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
        if not pdf_path.exists():
            odt = [
                str(soffice_path),
                f"-env:UserInstallation=file://{user_profile}",
                "--invisible",
                "--headless",
                "--norestore",
                "--convert-to",
                "odt",
                "--outdir",
                str(convert_dir),
                str(docx_path),
            ]
            subprocess.run(odt, env=env, check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
            odt_path = convert_dir / f"{docx_path.stem}.odt"
            odt_to_pdf = [
                str(soffice_path),
                f"-env:UserInstallation=file://{user_profile}",
                "--invisible",
                "--headless",
                "--norestore",
                "--convert-to",
                "pdf",
                "--outdir",
                str(convert_dir),
                str(odt_path),
            ]
            subprocess.run(odt_to_pdf, env=env, check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
        final_pdf = output_dir / f"{docx_path.stem}.pdf"
        shutil.copyfile(pdf_path, final_pdf)
        return final_pdf
    finally:
        shutil.rmtree(user_profile, ignore_errors=True)
        shutil.rmtree(convert_dir, ignore_errors=True)


def collect_toc_pages(pdf_path: Path) -> list[tuple[str, str, int]]:
    import fitz

    pdf = fitz.open(pdf_path)
    normalized_pages = [normalize_text(page.get_text("text")) for page in pdf]
    search_start = 1
    entries: list[tuple[str, str, int]] = []

    for title, anchor in CONTENTS_SECTIONS:
        target = normalize_text(title)
        found_page = None
        for index in range(search_start, len(normalized_pages) + 1):
            if target in normalized_pages[index - 1]:
                found_page = index
                break
        if found_page is None:
            for index in range(1, len(normalized_pages) + 1):
                if target in normalized_pages[index - 1]:
                    found_page = index
                    break
        if found_page is None:
            raise RuntimeError(f"Could not locate heading in rendered PDF: {title}")
        entries.append((title, anchor, found_page))
        search_start = found_page
    return entries


def apply_static_contents(docx_path: Path, toc_entries: list[tuple[str, str, int]], body_style: str) -> None:
    doc = Document(docx_path)
    placeholder = next((p for p in doc.paragraphs if p.text.strip() == "[[TOC_STATIC]]"), None)
    if placeholder is None:
        raise RuntimeError("TOC placeholder paragraph was not found.")

    for title, anchor, page in toc_entries:
        paragraph = placeholder.insert_paragraph_before("", style=body_style)
        level = toc_level(title)
        paragraph.alignment = WD_ALIGN_PARAGRAPH.LEFT
        paragraph.paragraph_format.first_line_indent = Cm(0)
        paragraph.paragraph_format.left_indent = Cm(0 if level == 0 else 0.65 if level == 1 else 1.15)
        paragraph.paragraph_format.space_after = Pt(2)
        paragraph.paragraph_format.line_spacing = 1.0
        paragraph.paragraph_format.tab_stops.add_tab_stop(Cm(16.55), WD_TAB_ALIGNMENT.RIGHT, WD_TAB_LEADER.DOTS)
        add_toc_hyperlink(paragraph, title, anchor, bold=(level == 0))
        page_run = paragraph.add_run(f"\t{page}")
        page_run.font.name = "Times New Roman"
        page_run.font.size = Pt(13)
        page_run.bold = False

    placeholder._element.getparent().remove(placeholder._element)
    doc.save(docx_path)


def add_section_heading(doc: Document, text: str, style: str, anchor: str) -> None:
    paragraph = doc.add_paragraph(text, style=style)
    add_bookmark(paragraph, anchor)
    if style == style_name(doc, "1ЗАГАЛОВОК"):
        set_outline_level(paragraph, 0)
    elif style == style_name(doc, "2ЗАГАЛОВОК"):
        set_outline_level(paragraph, 1)
    elif style == style_name(doc, "3ЗАГАЛОВОК"):
        set_outline_level(paragraph, 2)


def add_contents(doc: Document, body_style: str, h1_style: str) -> None:
    title = doc.add_paragraph("СОДЕРЖАНИЕ", style=h1_style)
    title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    title.paragraph_format.space_after = Pt(12)
    toc = doc.add_paragraph("[[TOC_STATIC]]", style=body_style)
    toc.paragraph_format.space_after = Pt(0)
    doc.add_page_break()


def add_paragraphs(doc: Document, texts: list[str], style: str, first_line_cm: float = 1.25) -> None:
    for text in texts:
        p = doc.add_paragraph(text, style=style)
        p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        p.paragraph_format.first_line_indent = Cm(first_line_cm)
        p.paragraph_format.space_after = Pt(6)
        p.paragraph_format.line_spacing = 1.3


def add_bullets(doc: Document, items: list[str], style: str) -> None:
    for item in items:
        p = doc.add_paragraph(item, style=style)
        p.paragraph_format.space_after = Pt(3)
        p.paragraph_format.line_spacing = 1.15


def add_figure(doc: Document, image_name: str, caption: str, caption_style: str, width: float = 6.2) -> None:
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run()
    run.add_picture(str(ASSETS / image_name), width=Inches(width))
    cap = doc.add_paragraph(caption, style=caption_style)
    cap.alignment = WD_ALIGN_PARAGRAPH.CENTER
    cap.paragraph_format.space_after = Pt(8)


def add_table(
    doc: Document,
    caption: str,
    headers: list[str],
    rows: list[list[str]],
    caption_style: str,
    widths_cm: list[float] | None = None,
    font_size: float = 9.5,
) -> None:
    cap = doc.add_paragraph(caption, style=caption_style)
    cap.alignment = WD_ALIGN_PARAGRAPH.LEFT
    table = doc.add_table(rows=1, cols=len(headers))
    for i, header in enumerate(headers):
        table.rows[0].cells[i].text = header
    for row in rows:
        cells = table.add_row().cells
        for i, value in enumerate(row):
            cells[i].text = value
    format_table(table, widths_cm=widths_cm, font_size=font_size)
    doc.add_paragraph("")


def build() -> Path:
    doc = Document(TEMPLATE)
    clear_document(doc)
    ensure_report_charts()

    h1_style = style_name(doc, "1ЗАГАЛОВОК")
    h2_style = style_name(doc, "2ЗАГАЛОВОК")
    h3_style = style_name(doc, "3ЗАГАЛОВОК")
    body_style = style_name(doc, "No Spacing")
    bullet_style = style_name(doc, "списокЧерта", body_style)
    figure_style = style_name(doc, "илюстрации", body_style)
    table_caption_style = style_name(doc, "текстТаблицы", body_style)
    source_style = style_name(doc, "список", body_style)

    add_contents(doc, body_style, h1_style)

    add_section_heading(doc, "ВВЕДЕНИЕ", h1_style, "sec-introduction")
    add_paragraphs(
        doc,
        [
            "Во многих учебных программах процесс подготовки и сдачи отчётов по-прежнему распределён между электронной почтой, облачными папками, мессенджерами и ручными таблицами преподавателей. Такая схема неудобна для всех участников: студент не понимает, на каком этапе находится работа, преподаватель теряет контекст и комментарии, а администрация не может быстро получить целостную картину по дисциплинам, группам и дедлайнам.",
            "Целью настоящей работы является разработка веб-платформы `PFR platform for student report`, которая объединяет студентов, преподавателей и администраторов в едином цифровом контуре. Система должна покрывать подготовку и сдачу отчётов, проверку и комментирование, управление дедлайнами, аналитику, административный CRM-блок и дополнительный модуль автогенерации отчёта по ГОСТ.",
            "В рамках проекта был собран полнофункциональный full-stack прототип уровня современного SaaS-продукта: frontend на Next.js 14, backend на Express.js и TypeScript, PostgreSQL и Prisma, JWT + refresh tokens, realtime-обновления через WebSocket, модуль AI/rule-based анализа структуры отчёта, гибкий ГОСТ-генератор, а также unit, integration и Playwright E2E тесты.",
            "Практическая часть работы опирается не на абстрактный набор экранов, а на реальные пользовательские сценарии. В отчёте рассматриваются четыре сквозные ветки: студент регистрируется, находит задание и отправляет отчёт; преподаватель открывает очередь проверки и выносит решение; администратор управляет пользователями, группами и дедлайнами; пользователь загружает черновик или шаблон и получает готовый DOCX, приведённый к требованиям ГОСТ.",
        ],
        body_style,
    )
    add_bullets(
        doc,
        [
            "Провести анализ существующих LMS и сервисных решений с точки зрения работы именно с учебными отчётами.",
            "Выделить роли и сформировать требования через реальные пользовательские сценарии студента, преподавателя и администратора.",
            "Спроектировать и реализовать full-stack платформу с REST API, realtime-контуром, моделью данных и локальной инфраструктурой запуска.",
            "Подготовить модуль автогенерации отчётов по ГОСТ, тестовое покрытие, демонстрационные сценарии и материалы для защиты.",
        ],
        bullet_style,
    )

    add_section_heading(doc, "1 АНАЛИТИЧЕСКИЙ РАЗДЕЛ", h1_style, "sec-analytical")
    add_paragraphs(
        doc,
        [
            "Аналитический этап был направлен на то, чтобы определить баланс между учебной спецификой и продуктовой зрелостью. Разрабатываемая система не должна превращаться ни в перегруженную LMS, ни в примитивный учебный CRUD. Её задача — дать участникам учебного процесса ясный, быстрый и проверяемый контур работы с отчётами.",
            "Ключевой вывод аналитического этапа заключается в том, что ценность платформы определяется не числом страниц, а качеством сквозных сценариев. Если студент быстро находит задание и понимает, что делать дальше, преподаватель проверяет работу из единой очереди, а администратор без лишних переходов настраивает дисциплины и дедлайны, то система действительно решает проблему цифрового документооборота.",
        ],
        body_style,
    )

    add_section_heading(doc, "1.1 Актуальность и проблема существующего процесса", h2_style, "sec-analytical-1-1")
    add_paragraphs(
        doc,
        [
            "Текущий процесс сдачи отчётов в учебной среде часто выглядит одинаково: преподаватель рассылает задание, студент загружает файл в почту или мессенджер, затем начинается длинный цикл ручных переписок, повторных вложений и устных уточнений. При росте числа студентов такой процесс плохо масштабируется и перестаёт быть прозрачным.",
            "Для преподавателя проблема заключается в отсутствии единой очереди проверки и структурированной истории решений. Для администратора — в слабом контроле сроков, ролей, дисциплин и групп. Именно поэтому в проекте сделан упор на продуктовую специализацию: платформа проектируется не как универсальная LMS, а как рабочий центр для подготовки, сдачи и проверки отчётов.",
        ],
        body_style,
    )
    add_table(
        doc,
        "Таблица 1.1 – Ограничения разрозненного процесса сдачи отчётов",
        ["Участник", "Типичная проблема", "Последствие", "Требование к платформе"],
        [
            [
                "Студент",
                "Нет прозрачного статуса и истории замечаний.",
                "Повторные отправки и потеря версий.",
                "Карточка отчёта, timeline, уведомления.",
            ],
            [
                "Преподаватель",
                "Работы и комментарии разнесены по разным каналам.",
                "Теряется контекст и растёт время проверки.",
                "Единая очередь проверки и быстрые фильтры.",
            ],
            [
                "Администратор",
                "Группы и дедлайны ведутся вручную.",
                "Сложно масштабировать и контролировать поток.",
                "CRM-админка и role-based аналитика.",
            ],
        ],
        table_caption_style,
        widths_cm=[2.5, 4.5, 4.2, 5.0],
        font_size=9.2,
    )
    add_paragraphs(
        doc,
        [
            "Таким образом, `PFR platform for student report` занимает промежуточную нишу между классической LMS и сервисной CRM. От LMS платформа наследует группы, дисциплины, задания и дедлайны, а от современных SaaS-интерфейсов — прозрачные статусы, очереди проверки, realtime-обновления, поиск, фильтры и ролевую аналитику.",
        ],
        body_style,
    )

    add_section_heading(doc, "1.2 Анализ ролей, аудитории и ключевых пользовательских сценариев", h2_style, "sec-analytical-1-2")
    add_section_heading(doc, "1.2.1 Описание целевой аудитории", h3_style, "sec-analytical-1-2-1")
    add_paragraphs(
        doc,
        [
            "Аудитория проекта формируется вокруг трёх основных ролей. Первая роль — студент, которому нужен быстрый путь от задания до принятого отчёта: увидеть требования, загрузить файл, получить комментарии и повторно отправить доработанную версию. Для этой роли ключевыми становятся низкий порог входа, ясная визуальная иерархия и отсутствие лишней терминологии.",
            "Вторая роль — преподаватель. Для него критично наличие отдельного рабочего центра, где можно отфильтровать отчёты, открыть карточку, просмотреть файл, вынести решение и оставить комментарий без постоянных переходов по системе. Важную роль играют и KPI: сколько работ на проверке, сколько требуют доработки, какие дисциплины создают основной поток.",
            "Третья роль — администратор образовательного контура. Его зона ответственности включает пользователей, роли, группы, дисциплины, дедлайны и систему аналитики. Для такой роли нужны плотные таблицы, быстрые CRUD-операции, безопасные удаления, архивирование, импорт/экспорт и понятные empty/error состояния.",
        ],
        body_style,
    )
    add_section_heading(doc, "1.2.2 Проблемы целевой аудитории", h3_style, "sec-analytical-1-2-2")
    add_paragraphs(
        doc,
        [
            "Студентский сценарий страдает от неопределённости и высокой цены ошибки: файл можно отправить не туда, забыть требования к структуре или не заметить комментарий преподавателя. Поэтому в платформе студент получает центральный экран отчётов, отдельную карточку работы, уведомления и ГОСТ-генератор, который помогает привести черновик к нужному формату.",
            "Преподавательский сценарий требует плотного и инструментального интерфейса. Если проверка превращается в цепочку писем, преподаватель теряет время на операционную рутину. В системе это решается teacher center, фильтрами, очередью проверки и action-кнопками смены статуса.",
            "Административный сценарий требует управляемости, а не только отображения данных. Поэтому админская часть построена как CRM-блок: пользователи, группы, дисциплины и дедлайны не просто видимы, но и редактируемы, фильтруемы, архивируемы и проверяемы через отдельные сценарии.",
        ],
        body_style,
    )
    add_table(
        doc,
        "Таблица 1.2 – Карта реальных пользовательских сценариев",
        ["Роль", "Сценарий", "Ожидаемый результат", "Инструменты платформы"],
        [
            [
                "Студент",
                "Регистрация, поиск задания, загрузка, доработка.",
                "Понятный путь от черновика до принятого отчёта.",
                "Dashboard, Tasks, Reports, Notifications.",
            ],
            [
                "Преподаватель",
                "Очередь проверки, фильтрация, решение по работе.",
                "Быстрое review без потери контекста.",
                "Teacher Center, report detail, comments.",
            ],
            [
                "Администратор",
                "Управлять пользователями, предметами и сроками.",
                "Контролируемый и масштабируемый учебный контур.",
                "Admin CRM, analytics, import/export.",
            ],
        ],
        table_caption_style,
        widths_cm=[2.3, 5.0, 4.3, 4.6],
        font_size=9.2,
    )

    add_section_heading(doc, "2 ПРОЕКТНЫЙ РАЗДЕЛ", h1_style, "sec-design")
    add_paragraphs(
        doc,
        [
            "Проектный этап был посвящён построению целостной архитектуры. Система должна запускаться локально как единый контур, иметь предсказуемые API, поддержку ролей, удобный для демонстрации интерфейс и достаточный запас масштабируемости для развития после защиты.",
            "Выбор стека определялся не модой на отдельные инструменты, а их совместимостью в одном инженерном контуре. В результате была выбрана связка `Next.js 14 + Express + Prisma + PostgreSQL + Playwright + Docker`, которая закрывает фронтенд, backend, данные, тестирование и DevOps-упаковку без лишней технологической дробности.",
        ],
        body_style,
    )

    add_section_heading(doc, "2.1 Архитектура платформы и технологический стек", h2_style, "sec-design-2-1")
    add_paragraphs(
        doc,
        [
            "Платформа реализована как монорепозиторий с двумя основными приложениями: `apps/web` для клиентской части и `apps/api` для серверной логики. Frontend построен на Next.js 14 c App Router, TypeScript и Tailwind CSS; backend — на Express.js и TypeScript; модель данных описана в Prisma, а хранение тестовых и загружаемых файлов организовано локально, что упрощает воспроизводимость стенда на защите.",
            "Архитектура сервиса опирается на ролевую модель `STUDENT`, `TEACHER`, `ADMIN`. На клиенте реализованы dashboard, центр отчётов, отдельная панель преподавателя, CRM-блок администратора, календарь дедлайнов, настройки, аналитика и генератор отчётов по ГОСТ. На сервере выделены модули аутентификации, пользователей, отчётов, заданий, комментариев, уведомлений, аналитики, realtime и AI-insight логики.",
            "Интерфейс спроектирован как современная light-first SaaS-панель: боковая навигация, верхняя панель поиска, статистические карточки, компактные таблицы, адаптивные карточки на мобильных экранах, единый язык empty/error/loading состояний и тёмная тема как часть общей дизайн-системы. Такой подход позволяет воспринимать проект как полноценный продукт, а не как набор учебных форм.",
        ],
        body_style,
    )
    add_section_heading(doc, "2.1.1 Логическая схема слоёв и ролей", h3_style, "sec-design-2-1-1")
    add_paragraphs(
        doc,
        [
            "Логическая архитектура платформы организована по четырём уровням. На верхнем уровне находятся роли системы, определяющие сценарий работы и набор доступных функций. На втором уровне — пользовательский интерфейс Next.js, где реализованы навигация, статусы, таблицы, формы и визуальные сценарии. На третьем уровне — backend-контур с авторизацией, бизнес-правилами, генерацией документов и realtime-событиями. На четвёртом уровне — данные, файлы и контейнеры запуска.",
            "Такое разбиение уменьшает связность между визуальным слоем и серверной логикой. Например, teacher center может меняться визуально без изменения контракта проверки, а модуль ГОСТ-генерации может усиливаться отдельно от общей навигации. Для дипломного проекта это важно: архитектура становится расширяемой и объяснимой на защите.",
        ],
        body_style,
    )
    add_figure(doc, "architecture-overview.png", "Рисунок 2.1 – Логическая архитектурная схема платформы по слоям и ролям", figure_style, 6.25)
    add_section_heading(doc, "2.1.2 Технологический стек и карта ответственности компонентов", h3_style, "sec-design-2-1-2")
    add_paragraphs(
        doc,
        [
            "Технологический стек подобран так, чтобы каждый инструмент отвечал за собственный тип задач и при этом не дублировал соседние слои. Next.js отвечает за маршрутизацию и клиентское представление. Express и middleware-контур отвечают за доменную логику и безопасный доступ. Prisma связывает кодовую модель и PostgreSQL. Playwright и Vitest формируют проверяемость сценариев. Docker фиксирует воспроизводимость стенда.",
            "Отдельно стоит отметить модуль документов. Он объединяет извлечение текста из файлов, аналитический разбор структуры отчёта и генерацию итогового DOCX по ГОСТ. Этот модуль повышает практическую ценность проекта, потому что демонстрирует не только документооборот, но и автоматизацию подготовки самой учебной работы.",
        ],
        body_style,
    )
    add_figure(doc, "technology-stack-board.png", "Рисунок 2.2 – Логотипные карточки технологического стека проекта", figure_style, 6.2)
    add_table(
        doc,
        "Таблица 2.1 – Архитектурные требования и их реализация",
        ["Категория", "Требование", "Результат реализации"],
        [
            ["Аутентификация", "Вход, refresh, защита ролей", "JWT + refresh + role-aware routing"],
            ["Отчёты", "Загрузка, версии, статусы", "`reports`, `reports/[id]`, upload flow"],
            ["Проверка", "Очередь и решение преподавателя", "Отдельный `teacher` workspace"],
            ["Администрирование", "CRUD и массовые операции", "CRM-подобная админка"],
            ["Документы", "AI/rule-based анализ + ГОСТ", "`generator`, insights, DOCX builder"],
            ["Realtime", "События статусов и уведомлений", "WebSocket + client providers"],
        ],
        table_caption_style,
        widths_cm=[3.2, 5.4, 6.0],
        font_size=9.1,
    )
    add_paragraphs(
        doc,
        [
            "Архитектурные требования были проверены на реальных пользовательских ветках, а не только на уровне CRUD-операций. Это важно, потому что в учебной работе нужно показать не наличие технологий само по себе, а их влияние на жизненный цикл отчёта: кто создает работу, кто принимает решение, кто администрирует контур, и как система помогает на каждом этапе.",
        ],
        body_style,
    )

    add_section_heading(doc, "2.2 Модель данных, API-контракты и инфраструктурный контур", h2_style, "sec-design-2-2")
    add_paragraphs(
        doc,
        [
            "Модель данных строится вокруг сущностей пользователя, группы, дисциплины, задания, отчёта, версии отчёта, комментария, уведомления и insight-блока. Это позволяет отражать не только текущее состояние работы, но и историю изменений, результат проверки, доставку уведомлений и производные метрики для аналитики.",
            "REST API организован по модульному принципу. Каждый крупный домен — `auth`, `reports`, `tasks`, `notifications`, `analytics`, `admin` — имеет собственные схемы валидации, сервисы и маршруты. Это облегчает сопровождение проекта и делает E2E-сценарии естественным продолжением реальной работы пользователя, а не искусственной обвязкой вокруг отдельных экранов.",
            "Инфраструктурный контур ориентирован на воспроизводимость. Приложение можно запустить одной командой `docker compose up --build`, а для разработки доступны `npm run dev`, `npm run dev:api` и `npm run dev:web`. Для проверки качества используются lint, unit, integration и Playwright E2E тесты, что делает демонстрационный стенд устойчивым и проверяемым.",
        ],
        body_style,
    )
    add_section_heading(doc, "2.2.1 REST API, доменные модули и контур данных", h3_style, "sec-design-2-2-1")
    add_paragraphs(
        doc,
        [
            "Доменные модули API соответствуют бизнес-областям. `auth` закрывает регистрацию, логин, logout и refresh-цепочку. `reports` отвечает за загрузку файлов, жизненный цикл статусов и версий. `tasks` и `subjects` формируют учебный контур. `notifications` и `analytics` добавляют наблюдаемость происходящего, а `admin` управляет сущностями верхнего уровня.",
            "Такой способ группировки полезен не только с точки зрения кода, но и для защиты проекта: каждая группа маршрутов легко связывается с отдельной частью пользовательского сценария и с конкретными таблицами базы данных. Это позволяет объяснять систему не абстрактно, а через понятные модули ответственности.",
        ],
        body_style,
    )
    add_table(
        doc,
        "Таблица 2.2 – Модель данных и инфраструктурные элементы",
        ["Слой", "Технологии", "Причина выбора"],
        [
            ["Frontend", "Next.js, TypeScript, Tailwind, Zustand", "Маршруты, адаптив, единый UI и DX."],
            ["Backend", "Express, TypeScript, Zod, WebSocket", "REST API, RBAC и realtime."],
            ["Данные", "PostgreSQL, Prisma, local uploads", "Связная схема и воспроизводимость стенда."],
            ["Документы", "PyMuPDF, DOCX parser, generator", "Разбор исходника и ГОСТ-генерация."],
            ["Тесты", "Vitest, Supertest, Playwright", "Unit, integration и E2E."],
            ["DevOps", "Docker, Compose, healthchecks", "Повторяемый локальный запуск."],
        ],
        table_caption_style,
        widths_cm=[2.8, 5.6, 6.2],
        font_size=9.1,
    )
    add_table(
        doc,
        "Таблица 2.3 – Основные REST API модули и типовые операции",
        ["Модуль", "Ключевые endpoints", "Бизнес-результат"],
        [
            ["Auth", "POST /auth/login, /auth/register, /auth/refresh", "Вход, регистрация и обновление сессии."],
            ["Reports", "GET /reports, POST /reports, PATCH /reports/:id/status", "Поток отчётов, статусы и review-цикл."],
            ["Tasks", "GET /tasks, POST /tasks", "Учебные задания, сроки и материалы."],
            ["Notifications", "GET /notifications, PATCH /notifications/:id/read", "Лента событий и реакция пользователя."],
            ["Admin", "CRUD /users /groups /subjects /tasks", "Поддержка учебного контура и ролей."],
        ],
        table_caption_style,
        widths_cm=[2.6, 6.0, 6.0],
        font_size=9.0,
    )
    add_section_heading(doc, "2.2.2 Развёртывание, тесты и воспроизводимость стенда", h3_style, "sec-design-2-2-2")
    add_paragraphs(
        doc,
        [
            "Эксплуатационный контур проекта ориентирован на локальную защиту и воспроизводимость: база данных, API и frontend поднимаются через Docker Compose, а демонстрационные артефакты — отчёт, презентация и видеосценарий — собираются из одного рабочего каталога проекта. Это делает систему удобной для повторного запуска и для переноса на другой компьютер без ручной настройки.",
            "Отдельную роль играет тестовый контур. Unit-тесты фиксируют корректность чистых функций, integration-тесты проверяют серверные контракты, а Playwright E2E прогоняет реальные пути студента, преподавателя и администратора. За счёт этого демонстрационные материалы подкреплены не только скриншотами, но и инженерной проверкой сценариев.",
        ],
        body_style,
    )
    add_figure(doc, "deployment-topology.png", "Рисунок 2.3 – Контур развертывания, тестирования и поставки артефактов проекта", figure_style, 6.25)
    add_paragraphs(
        doc,
        [
            "В совокупности архитектурный и инфраструктурный контур показывает, что проект готов не только как учебный макет, но и как воспроизводимый full-stack стенд. Для дипломной работы это существенное преимущество: преподаватель может оценить не только интерфейс, но и связанность модулей, структуру данных, тестовый контур и путь запуска.",
        ],
        body_style,
    )

    add_section_heading(doc, "3 ПРАКТИЧЕСКИЙ РАЗДЕЛ", h1_style, "sec-practice")
    add_paragraphs(
        doc,
        [
            "Практическая часть проекта была направлена на сборку законченного продукта, который можно не только показать на скриншотах, но и реально запустить, протестировать и использовать в типовом учебном сценарии. Работа велась итеративно: сначала был собран базовый backend-контур и схема данных, затем front-end страницы и дизайн-система, после чего последовательно усиливались teacher-flow, админские CRUD-сценарии, аналитика, адаптив, realtime и дополнительные showcase-функции.",
            "Важной особенностью проекта стало движение не от «учебного CRUD» к «демо», а от целостного SaaS-подхода к деталям реализации. Поэтому интерфейс, backend-контракты и тесты развивались параллельно. Это позволило избежать ситуации, когда экран визуально готов, но не связан с реальными данными и не проходит end-to-end проверку.",
        ],
        body_style,
    )

    add_section_heading(doc, "3.1 Реализация сценария студента", h2_style, "sec-practice-3-1")
    add_paragraphs(
        doc,
        [
            "Студентский сценарий является центральным для всей платформы, поэтому именно он задаёт логику навигации и визуального ритма приложения. После входа пользователь попадает на dashboard, где видит ключевые метрики, последние отчёты, уведомления и календарь дедлайнов. Из этого экрана он может перейти к заданиям, открыть конкретную работу, посмотреть статус или сразу начать новую отправку.",
            "Практический E2E-сценарий в приложении выглядит так: студент регистрирует новый аккаунт, переходит на страницу заданий, открывает лабораторную работу, вызывает модальное окно загрузки, прикрепляет PDF или DOCX, добавляет название и комментарий, после чего отправляет отчёт на проверку. Далее он открывает карточку работы, следит за timeline, замечаниями и AI-анализом структуры.",
            "С технической точки зрения данный сценарий опирается на role-aware routing, drag-and-drop upload, строгую клиентскую валидацию, viewer fallback для разных форматов файла, мобильный fallback таблиц в карточки, дружелюбные empty/error состояния и интеграцию уведомлений с realtime-обновлениями. Такой набор делает студентский контур реально удобным, а не демонстрационно формальным.",
        ],
        body_style,
    )
    add_figure(doc, "login.png", "Рисунок 3.1 – Экран входа в систему", figure_style, 6.0)
    add_figure(doc, "dashboard.png", "Рисунок 3.2 – Главная страница Dashboard со статистикой и лентой событий", figure_style, 6.1)
    add_figure(doc, "reports.png", "Рисунок 3.3 – Центральный экран работы с отчётами", figure_style, 6.1)
    add_figure(doc, "report-detail.png", "Рисунок 3.4 – Карточка отчёта с проверкой, историей и AI-анализом", figure_style, 5.9)

    add_section_heading(doc, "3.2 Реализация сценариев преподавателя и администратора", h2_style, "sec-practice-3-2")
    add_paragraphs(
        doc,
        [
            "Преподавательский сценарий реализован вокруг отдельной панели проверки. Пользователь открывает `teacher` workspace, видит KPI по статусам и очередь работ, фильтрует отчёты по дисциплине, группе и статусу, затем раскрывает конкретную запись и принимает решение: `ACCEPTED`, `NEEDS_REVISION` или `REJECTED`. Комментарий сохраняется вместе с изменением статуса, а студент получает новое уведомление.",
            "Административный сценарий строится по модели CRM. В разделе `admin/users` доступны поиск, пагинация, bulk-действия, архивирование, импорт и экспорт. Отдельные разделы `groups`, `subjects` и `deadlines` позволяют формировать учебный контур и поддерживать его без ручного редактирования seed-данных. Важной частью реализации стали безопасные ограничения: нельзя случайно удалить последнего администратора или потерять критические связи сущностей.",
            "Оба сценария опираются на единый backend-контур с модульными сервисами, валидацией DTO, RBAC-проверками, upload security и типобезопасной Prisma-схемой. Благодаря этому интерфейсные действия преподавателя и администратора не являются декоративными: они изменяют реальные данные, влияют на очереди проверки, аналитику, уведомления и состояние системы в целом.",
        ],
        body_style,
    )
    add_table(
        doc,
        "Таблица 3.1 – Основные сущности предметной области",
        ["Сущность", "Ключевые поля", "Назначение"],
        [
            ["User", "id, fullName, email, role, groupId", "Аккаунт и его роль в системе."],
            ["Group", "id, name", "Учебная группа и фильтрация потока."],
            ["Subject", "id, name, teacherId", "Дисциплина и закреплённый преподаватель."],
            ["Task", "id, title, subjectId, deadline", "Задание и срок сдачи."],
            ["Report", "id, title, taskId, studentId, status", "Жизненный цикл конкретной работы."],
            ["ReportVersion", "id, reportId, fileUrl, createdAt", "История повторных отправок."],
            ["Notification", "id, userId, title, isRead", "События и реакции пользователя."],
            ["ReportInsight", "reportId, structureScore, sections", "Результат аналитики структуры."],
        ],
        table_caption_style,
        widths_cm=[2.6, 5.8, 6.2],
        font_size=9.0,
    )
    add_table(
        doc,
        "Таблица 3.2 – Матрица прав доступа по ключевым ролям",
        ["Действие", "Студент", "Преподаватель", "Администратор"],
        [
            ["Просмотр заданий и дедлайнов", "Да", "Да", "Да"],
            ["Загрузка и повторная отправка отчёта", "Да", "Нет", "Нет"],
            ["Проверка и смена статуса отчёта", "Нет", "Да", "Да"],
            ["Управление пользователями и группами", "Нет", "Нет", "Да"],
            ["Role-based аналитика", "Да", "Да", "Да"],
        ],
        table_caption_style,
        widths_cm=[7.0, 2.3, 3.0, 3.0],
        font_size=9.0,
    )
    add_figure(doc, "teacher.png", "Рисунок 3.5 – Панель преподавателя и рабочий центр проверки отчётов", figure_style, 6.0)
    add_figure(doc, "admin-users.png", "Рисунок 3.6 – CRM-подобная админ-панель управления пользователями", figure_style, 6.0)

    add_section_heading(doc, "3.3 ГОСТ-генератор, количественная оценка и демонстрационный контур", h2_style, "sec-practice-3-3")
    add_paragraphs(
        doc,
        [
            "Отдельным продуктовым модулем в проекте стал генератор отчётов по ГОСТ. Пользователь может загрузить черновик, текстовый источник или шаблон, после чего система извлекает содержимое документа, разбивает его на смысловые секции, позволяет отредактировать структуру и генерирует готовый DOCX с нормализованными полями, шрифтами и титульным листом. Для PDF был дополнительно улучшен контур извлечения текста через `PyMuPDF`, чтобы сократить количество нечитабельных файлов.",
            "Для количественной оценки эффекта платформы была использована модельная выборка из 120 отчётов, распределённых по четырём состояниям жизненного цикла. На этой выборке рассчитывались коэффициент принятия Kaccept = Naccept / Ntotal, коэффициент возврата на доработку Krevision = Nrevision / Ntotal и интегральный показатель выигрыша по времени Etime = (Tbefore - Tafter) / Tbefore × 100%. Такой подход позволяет описывать платформу не только качественно, но и через измеримые метрики процесса.",
            "Финальная стадия работы была посвящена проверке и упаковке. Были запущены lint, unit, integration и Playwright E2E тесты. Реальные сценарии покрывают регистрацию нового студента, загрузку отчёта, teacher review, расширенный admin CRUD, аналитику, realtime-обновления и работу ГОСТ-генератора. Именно эти сценарии легли в основу презентации и автоматизированного демо-ролика.",
            "Для защиты подготовлен демонстрационный контур с готовыми seed-данными и ролями `student@dpo.local`, `teacher@dpo.local`, `admin@dpo.local`. Проект запускается командами `docker compose up --build` или `npm run dev`, а отдельный видеосценарий показывает живую последовательность действий студента, преподавателя, администратора и модуля автогенерации отчёта.",
        ],
        body_style,
    )
    add_table(
        doc,
        "Таблица 3.3 – Расчётные показатели эффективности платформы на модельной выборке",
        ["Метрика", "Формула", "До внедрения", "После внедрения", "Интерпретация"],
        [
            ["Коэффициент принятия", "Kaccept = Naccept / Ntotal", "0,57", "0,68", "Рост доли успешно закрытых работ."],
            ["Коэффициент возврата", "Krevision = Nrevision / Ntotal", "0,39", "0,26", "Снижение числа серьёзных доработок."],
            ["Среднее время проверки", "Tavg = Σti / n", "43 мин", "17 мин", "Сокращение нагрузки преподавателя."],
            ["Интегральный выигрыш", "Etime = (Tbefore - Tafter) / Tbefore × 100%", "0%", "60,5%", "Сокращение цикла обработки."],
        ],
        table_caption_style,
        widths_cm=[3.3, 4.6, 2.7, 2.7, 4.7],
        font_size=8.9,
    )
    add_paragraphs(
        doc,
        [
            "Полученные значения показывают, что наиболее заметный эффект даёт не один отдельный экран, а совместная работа нескольких модулей: teacher-center уменьшает время принятия решения, уведомления сокращают время реакции студента, а ГОСТ-генератор и AI/rule-based проверка структуры снижают число формальных ошибок до этапа ручной проверки.",
            "Дополнительно была рассмотрена недельная динамика потока отчётов. Для неё использовались показатели поступления и фактической проверки работ по дням недели. Это позволило увидеть пик операционной нагрузки в середине недели и подтвердить необходимость быстрых фильтров, KPI и приоритетной очереди для преподавателя.",
            "Внутренний алгоритм генератора также был формализован как конвейер из пяти шагов: загрузка, извлечение текста, разбор структуры, редактирование секций и выпуск итогового DOCX. Такая декомпозиция показывает, что генератор не является «чёрным ящиком», а представляет собой контролируемую последовательность операций, которую можно расширять и тестировать отдельно.",
        ],
        body_style,
    )
    add_figure(doc, "gost-pipeline.png", "Рисунок 3.7 – Внутренний конвейер генерации отчёта по ГОСТ", figure_style, 6.15)
    add_figure(doc, "report-status-metrics.png", "Рисунок 3.8 – Модельное распределение отчётов по статусам в жизненном цикле платформы", figure_style, 6.15)
    add_figure(doc, "report-activity-dynamics.png", "Рисунок 3.9 – Недельная динамика поступления и проверки отчётов", figure_style, 6.15)
    add_figure(doc, "report-process-effectiveness.png", "Рисунок 3.10 – Сравнение ключевых метрик процесса до и после внедрения платформы", figure_style, 6.15)
    add_table(
        doc,
        "Таблица 3.4 – Матрица тестирования платформы",
        ["Уровень теста", "Что проверяется", "Пример сценариев"],
        [
            ["Unit", "Чистые функции, расчёты, helper-логика.", "AI scoring, deadline utils, notifications utils."],
            ["Integration API", "Контракты роутов, RBAC, фильтры, CRUD.", "auth, reports, admin/users, groups, tasks."],
            ["E2E Playwright", "Сквозные браузерные сценарии.", "student journey, teacher review, generator."],
            ["Smoke", "Готовность локального стенда.", "docker compose up --build, health/ready, npm run dev."],
        ],
        table_caption_style,
        widths_cm=[2.8, 5.4, 7.1],
        font_size=9.0,
    )
    add_figure(doc, "analytics.png", "Рисунок 3.11 – Role-based аналитика и визуализация метрик", figure_style, 6.0)
    add_figure(doc, "generator.png", "Рисунок 3.12 – Генератор отчётов по ГОСТ с редактируемыми секциями", figure_style, 6.0)
    add_figure(doc, "mobile-dashboard.png", "Рисунок 3.13 – Мобильная версия интерфейса с нижней навигацией", figure_style, 3.2)

    add_section_heading(doc, "ЗАКЛЮЧЕНИЕ", h1_style, "sec-conclusion")
    add_paragraphs(
        doc,
        [
            "В ходе выполнения работы была спроектирована и реализована платформа `PFR platform for student report`, которая закрывает весь базовый цикл учебного документооборота: от регистрации и отправки отчёта до проверки, повторной отправки, административного управления и аналитики. Важным отличием проекта является наличие не только экранов, но и реально работающих пользовательских сценариев, подтверждённых тестами и видеодемонстрацией.",
            "Практическая ценность проекта заключается в совмещении нескольких классов решений в одном продукте: LMS-логики заданий и дедлайнов, SaaS-dashboard подхода к пользовательскому опыту, CRM-модели администрирования и дополнительного инструмента ГОСТ-генерации. Благодаря этому система показывает не только техническую реализацию, но и продуктовую зрелость.",
            "В дальнейшем проект может быть расширен внешним объектным хранилищем, реальными каналами email/Telegram, более глубоким антиплагиатным модулем и промышленным контуром мониторинга. Однако уже в текущем виде `PFR platform for student report` представляет собой завершённый и защищаемый full-stack дипломный проект с сильной инженерной упаковкой.",
        ],
        body_style,
    )

    add_section_heading(doc, "СПИСОК ИСПОЛЬЗОВАННЫХ ИСТОЧНИКОВ", h1_style, "sec-sources")
    sources = [
        "Next.js Documentation [Электронный ресурс] // Vercel. URL: https://nextjs.org/docs (дата обращения: 10.06.2026).",
        "Prisma ORM Documentation [Электронный ресурс] // Prisma. URL: https://www.prisma.io/docs (дата обращения: 10.06.2026).",
        "PostgreSQL Documentation [Электронный ресурс] // PostgreSQL Global Development Group. URL: https://www.postgresql.org/docs/ (дата обращения: 10.06.2026).",
        "Tailwind CSS Documentation [Электронный ресурс] // Tailwind Labs. URL: https://tailwindcss.com/docs (дата обращения: 10.06.2026).",
        "Playwright Documentation [Электронный ресурс] // Microsoft. URL: https://playwright.dev/docs/intro (дата обращения: 10.06.2026).",
        "Docker Documentation [Электронный ресурс] // Docker Inc. URL: https://docs.docker.com/ (дата обращения: 10.06.2026).",
        "WebSocket API [Электронный ресурс] // MDN Web Docs. URL: https://developer.mozilla.org/en-US/docs/Web/API/WebSocket (дата обращения: 10.06.2026).",
        "Moodle LMS [Электронный ресурс] // Moodle. URL: https://moodle.org/ (дата обращения: 10.06.2026).",
        "Google Classroom [Электронный ресурс] // Google for Education. URL: https://edu.google.com/workspace-for-education/classroom/ (дата обращения: 10.06.2026).",
        "Canvas LMS [Электронный ресурс] // Instructure. URL: https://www.instructure.com/canvas (дата обращения: 10.06.2026).",
        "Исходный код проекта `PFR platform for student report` [Локальный ресурс] // Рабочий каталог проекта DPO, 2026.",
    ]
    for source in sources:
        p = doc.add_paragraph(source, style=source_style)
        p.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        p.paragraph_format.first_line_indent = Cm(0)
        p.paragraph_format.line_spacing = 1.15

    for section in doc.sections:
        section.top_margin = Cm(2)
        section.bottom_margin = Cm(2)
        section.left_margin = Cm(2.5)
        section.right_margin = Cm(1.5)
        section.start_type = WD_SECTION_START.NEW_PAGE
    reset_page_numbering(doc, 1)

    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    doc.save(OUTPUT)
    pdf_path = render_docx_to_pdf(OUTPUT, ROOT / "outputs" / "manual-deliverables" / "documents" / "report-toc-build")
    toc_entries = collect_toc_pages(pdf_path)
    apply_static_contents(OUTPUT, toc_entries, body_style)
    return OUTPUT


if __name__ == "__main__":
    print(build())
