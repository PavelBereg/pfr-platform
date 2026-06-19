from __future__ import annotations

import math
import shutil
import subprocess
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont


ROOT = Path(__file__).resolve().parents[2]
LOGO_DIR = ROOT / "deliverables" / "brand-logos"
ASSETS_DIR = ROOT / "deliverables" / "assets"
TMP_LOGO_DIR = ASSETS_DIR / "_logo-cache"

FONT_TITLE = Path("/System/Library/Fonts/Avenir Next.ttc")
FONT_BODY = Path("/System/Library/Fonts/HelveticaNeue.ttc")
FONT_FALLBACK_BOLD = Path("/System/Library/Fonts/Supplemental/Arial Bold.ttf")
FONT_FALLBACK = Path("/System/Library/Fonts/Supplemental/Arial.ttf")

NAVY = (24, 63, 122)
NAVY_DARK = (17, 39, 78)
GOLD = (203, 159, 54)
GOLD_SOFT = (250, 244, 226)
TEXT = (21, 31, 51)
MUTED = (104, 118, 145)
BORDER = (217, 224, 236)
PANEL = (251, 252, 255)
WHITE = (255, 255, 255)
GREEN = (28, 177, 124)

STACK_GROUPS = [
    (
        "Frontend layer",
        "Интерфейс, маршрутизация и UI-контур",
        ["nextdotjs", "typescript", "tailwindcss"],
    ),
    (
        "Backend layer",
        "API, доменная логика и проверка доступа",
        ["express", "prisma"],
    ),
    (
        "Data & infrastructure",
        "СУБД, контейнеризация и воспроизводимый запуск",
        ["postgresql", "docker"],
    ),
    (
        "Quality & delivery",
        "E2E-проверки и демонстрационный контур",
        ["playwright"],
    ),
]

LOGO_META = {
    "nextdotjs": ("Next.js 14", "App Router, SSR, role routes", (17, 24, 39)),
    "typescript": ("TypeScript", "Единый typed frontend/backend", (49, 120, 198)),
    "tailwindcss": ("Tailwind CSS", "Design tokens, adaptive UI", (6, 182, 212)),
    "express": ("Express.js", "REST API, middleware, auth", (35, 40, 50)),
    "prisma": ("Prisma ORM", "Schema, client, typed queries", (45, 56, 72)),
    "postgresql": ("PostgreSQL", "Основное хранилище данных", (51, 103, 145)),
    "docker": ("Docker Compose", "web + api + db + reproducibility", (36, 150, 237)),
    "playwright": ("Playwright", "Сквозные E2E-сценарии", (45, 179, 86)),
}


def load_font(size: int, *, title: bool = False) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    primary = FONT_TITLE if title else FONT_BODY
    fallback = FONT_FALLBACK_BOLD if title else FONT_FALLBACK
    for candidate in (primary, fallback):
        if candidate.exists():
            try:
                return ImageFont.truetype(str(candidate), size=size)
            except OSError:
                continue
    return ImageFont.load_default()


def rgba(hex_color: str, alpha: int = 255) -> tuple[int, int, int, int]:
    value = hex_color.lstrip("#")
    return tuple(int(value[i : i + 2], 16) for i in (0, 2, 4)) + (alpha,)


def ensure_dir(path: Path) -> None:
    path.mkdir(parents=True, exist_ok=True)


def rounded_rect(draw: ImageDraw.ImageDraw, box: tuple[int, int, int, int], fill, outline=None, width: int = 0, radius: int = 28) -> None:
    draw.rounded_rectangle(box, radius=radius, fill=fill, outline=outline, width=width)


def add_shadow(base: Image.Image, box: tuple[int, int, int, int], radius: int = 28, blur: int = 20, offset: tuple[int, int] = (0, 14), color=(18, 38, 74, 38)) -> None:
    shadow = Image.new("RGBA", base.size, (0, 0, 0, 0))
    sdraw = ImageDraw.Draw(shadow)
    left, top, right, bottom = box
    shifted = (left + offset[0], top + offset[1], right + offset[0], bottom + offset[1])
    sdraw.rounded_rectangle(shifted, radius=radius, fill=color)
    shadow = shadow.filter(ImageFilter.GaussianBlur(blur))
    base.alpha_composite(shadow)


def add_glow(base: Image.Image, center: tuple[int, int], size: tuple[int, int], color: tuple[int, int, int, int], blur: int) -> None:
    layer = Image.new("RGBA", base.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(layer)
    x, y = center
    w, h = size
    draw.ellipse((x - w // 2, y - h // 2, x + w // 2, y + h // 2), fill=color)
    layer = layer.filter(ImageFilter.GaussianBlur(blur))
    base.alpha_composite(layer)


def create_canvas(width: int, height: int) -> Image.Image:
    image = Image.new("RGBA", (width, height), WHITE + (255,))
    add_glow(image, (int(width * 0.22), int(height * 0.18)), (680, 520), rgba("#E7EFFD", 190), 80)
    add_glow(image, (int(width * 0.82), int(height * 0.24)), (560, 420), rgba("#FCF0CB", 160), 90)
    add_glow(image, (int(width * 0.75), int(height * 0.82)), (720, 560), rgba("#F3F7FF", 200), 120)
    return image


def convert_svg_to_png(svg_path: Path, png_path: Path, size: int = 256) -> None:
    ensure_dir(png_path.parent)
    temp_dir = png_path.parent / "_ql_tmp"
    ensure_dir(temp_dir)
    subprocess.run(
        [
            "/usr/bin/qlmanage",
            "-t",
            "-s",
            str(size),
            "-o",
            str(temp_dir),
            str(svg_path),
        ],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    generated = temp_dir / f"{svg_path.name}.png"
    if not generated.exists():
        raise FileNotFoundError(f"Quick Look did not produce thumbnail for {svg_path}")
    shutil.move(str(generated), str(png_path))
    shutil.rmtree(temp_dir, ignore_errors=True)


def ensure_logo_png(name: str, size: int = 256) -> Path:
    svg_path = LOGO_DIR / f"{name}.svg"
    png_path = TMP_LOGO_DIR / f"{name}-{size}.png"
    if not png_path.exists():
        convert_svg_to_png(svg_path, png_path, size=size)
    return png_path


def paste_contain(base: Image.Image, overlay: Image.Image, box: tuple[int, int, int, int]) -> None:
    left, top, right, bottom = box
    target_w = right - left
    target_h = bottom - top
    src_w, src_h = overlay.size
    scale = min(target_w / src_w, target_h / src_h)
    resized = overlay.resize((max(1, int(src_w * scale)), max(1, int(src_h * scale))), Image.LANCZOS)
    x = left + (target_w - resized.width) // 2
    y = top + (target_h - resized.height) // 2
    base.alpha_composite(resized, (x, y))


def draw_header(draw: ImageDraw.ImageDraw, title: str, subtitle: str) -> None:
    draw.text((92, 64), title, fill=NAVY, font=load_font(54, title=True))
    draw.text((92, 138), subtitle, fill=GOLD, font=load_font(24))
    draw.line((92, 184, 260, 184), fill=GOLD, width=5)


def draw_chip(draw: ImageDraw.ImageDraw, x: int, y: int, text: str, fill: tuple[int, int, int], fg: tuple[int, int, int]) -> None:
    font = load_font(17)
    bbox = draw.textbbox((0, 0), text, font=font)
    w = bbox[2] - bbox[0] + 34
    rounded_rect(draw, (x, y, x + w, y + 36), fill=fill, radius=18)
    draw.text((x + 17, y + 8), text, fill=fg, font=font)


def draw_card(base: Image.Image, x: int, y: int, w: int, h: int, *, fill=PANEL, radius: int = 32) -> ImageDraw.ImageDraw:
    add_shadow(base, (x, y, x + w, y + h), radius=radius)
    overlay = Image.new("RGBA", base.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)
    rounded_rect(draw, (x, y, x + w, y + h), fill=fill, outline=BORDER + (255,), width=2, radius=radius)
    base.alpha_composite(overlay)
    return ImageDraw.Draw(base)


def draw_label_block(draw: ImageDraw.ImageDraw, x: int, y: int, title: str, subtitle: str, accent: tuple[int, int, int], *, width: int) -> None:
    draw.rounded_rectangle((x, y, x + 10, y + 44), radius=5, fill=accent)
    draw.text((x + 22, y - 2), title, fill=NAVY_DARK, font=load_font(26, title=True))
    draw.text((x + 22, y + 34), subtitle, fill=MUTED, font=load_font(18))


def multiline(draw: ImageDraw.ImageDraw, pos: tuple[int, int], text: str, *, font, fill, width: int, line_gap: int = 8) -> None:
    words = text.split()
    lines: list[str] = []
    current = ""
    for word in words:
        test = f"{current} {word}".strip()
        if draw.textbbox((0, 0), test, font=font)[2] <= width:
            current = test
        else:
            lines.append(current)
            current = word
    if current:
        lines.append(current)
    draw.multiline_text(pos, "\n".join(lines), fill=fill, font=font, spacing=line_gap)


def build_technology_stack_board(path: Path) -> None:
    image = create_canvas(1900, 1160)
    draw = ImageDraw.Draw(image)
    draw_header(draw, "Технологический стек платформы", "Логотипы технологий, сгруппированные по слоям архитектуры")

    section_boxes = [
        (92, 238, 840, 378),
        (968, 238, 840, 378),
        (92, 662, 840, 378),
        (968, 662, 840, 378),
    ]

    for (title, subtitle, logos), (x, y, w, h) in zip(STACK_GROUPS, section_boxes):
        draw_card(image, x, y, w, h, fill=(255, 255, 255, 255))
        draw = ImageDraw.Draw(image)
        draw_label_block(draw, x + 34, y + 28, title, subtitle, GOLD, width=w - 68)

        card_w = 214
        gap = 26
        total_width = len(logos) * card_w + (len(logos) - 1) * gap
        start_x = x + (w - total_width) // 2
        for index, logo_name in enumerate(logos):
            card_x = start_x + index * (card_w + gap)
            card_y = y + 112
            add_shadow(image, (card_x, card_y, card_x + card_w, card_y + 208), radius=28, blur=14, color=(23, 43, 79, 26))
            overlay = Image.new("RGBA", image.size, (0, 0, 0, 0))
            odraw = ImageDraw.Draw(overlay)
            rounded_rect(odraw, (card_x, card_y, card_x + card_w, card_y + 208), fill=(250, 251, 254, 255), outline=(223, 231, 242, 255), width=2, radius=28)
            image.alpha_composite(overlay)

            title_text, desc_text, brand = LOGO_META[logo_name]
            icon_bg = Image.new("RGBA", image.size, (0, 0, 0, 0))
            idraw = ImageDraw.Draw(icon_bg)
            rounded_rect(idraw, (card_x + 22, card_y + 20, card_x + 96, card_y + 94), fill=brand + (22,), radius=24)
            image.alpha_composite(icon_bg)

            logo = Image.open(ensure_logo_png(logo_name, 220)).convert("RGBA")
            paste_contain(image, logo, (card_x + 32, card_y + 30, card_x + 86, card_y + 84))

            draw = ImageDraw.Draw(image)
            draw.text((card_x + 22, card_y + 116), title_text, fill=NAVY_DARK, font=load_font(24, title=True))
            multiline(draw, (card_x + 22, card_y + 148), desc_text, font=load_font(16), fill=MUTED, width=card_w - 44)

    path.parent.mkdir(parents=True, exist_ok=True)
    image.convert("RGB").save(path, quality=95)


def build_architecture_overview(path: Path) -> None:
    image = create_canvas(1900, 1320)
    draw = ImageDraw.Draw(image)
    draw_header(draw, "Архитектурная схема PFR platform for student report", "Слои платформы, ролевые сценарии и связи между сервисами")

    board_x, board_y, board_w, board_h = 92, 238, 1716, 988
    draw_card(image, board_x, board_y, board_w, board_h, fill=(255, 255, 255, 255), radius=36)
    draw = ImageDraw.Draw(image)

    lanes = [
        ("Пользовательские роли", 286, (245, 249, 255)),
        ("Frontend / app shell", 500, (250, 249, 255)),
        ("Backend / domain services", 726, (247, 250, 255)),
        ("Data / documents / runtime", 952, (248, 250, 252)),
    ]
    for title, y, fill in lanes:
        rounded_rect(draw, (126, y, 1774, y + 166), fill=fill, outline=BORDER, width=2, radius=32)
        draw.text((154, y + 18), title, fill=NAVY_DARK, font=load_font(28, title=True))

    def node(
        x: int,
        y: int,
        w: int,
        h: int,
        title: str,
        subtitle: str,
        accent=(29, 79, 145),
        logo_name: str | None = None,
        monogram: str | None = None,
    ) -> None:
        add_shadow(image, (x, y, x + w, y + h), radius=28, blur=14, color=(20, 36, 72, 24))
        overlay = Image.new("RGBA", image.size, (0, 0, 0, 0))
        odraw = ImageDraw.Draw(overlay)
        rounded_rect(odraw, (x, y, x + w, y + h), fill=(255, 255, 255, 255), outline=(221, 229, 240, 255), width=2, radius=28)
        rounded_rect(odraw, (x + 22, y + 22, x + 74, y + 74), fill=accent + (28,), radius=18)
        image.alpha_composite(overlay)
        if logo_name:
            logo = Image.open(ensure_logo_png(logo_name, 180)).convert("RGBA")
            paste_contain(image, logo, (x + 28, y + 28, x + 68, y + 68))
        elif monogram:
            draw = ImageDraw.Draw(image)
            draw.text((x + 35, y + 34), monogram, fill=accent, font=load_font(24, title=True))
        draw = ImageDraw.Draw(image)
        draw.text((x + 92, y + 20), title, fill=NAVY_DARK, font=load_font(22, title=True))
        multiline(draw, (x + 28, y + 74), subtitle, font=load_font(16), fill=MUTED, width=w - 56)

    # Roles
    node(152, 330, 470, 98, "Студент", "Задания, отчёты, повторная отправка, ГОСТ-генератор", GOLD, None, "S")
    node(714, 330, 470, 98, "Преподаватель", "Teacher center, комментарии, review-решения и очередь проверки", (39, 102, 173), None, "T")
    node(1276, 330, 470, 98, "Администратор", "CRM-контур, пользователи, группы, дисциплины, дедлайны, аналитика", (24, 63, 122), None, "A")

    # Frontend
    node(152, 544, 520, 110, "Next.js App Router", "Ролевой dashboard, reports, tasks, notifications, generator, settings", (29, 79, 145), "nextdotjs")
    node(690, 544, 504, 110, "Type-safe UI layer", "TypeScript + Zustand + providers, auth bootstrap, theme, realtime state", (49, 120, 198), "typescript")
    node(1212, 544, 534, 110, "Tailwind / UI system", "Карточки, таблицы, формы, mobile UX и более строгая брендовая тема", (6, 182, 212), "tailwindcss")

    # Backend
    node(152, 770, 520, 110, "Express API", "Auth, reports, tasks, comments, notifications, files, analytics, admin", (35, 40, 50), "express")
    node(690, 770, 504, 110, "Domain services", "RBAC, DTO validation, AI/rule-based insights, report versioning, deadlines", (29, 79, 145), "prisma")
    node(1212, 770, 534, 110, "Realtime + DOCX pipeline", "WebSocket updates, PDF parsing, ГОСТ-builder, delivery of generated artefacts", (45, 179, 86), "playwright")

    # Data/runtime
    node(152, 996, 520, 110, "PostgreSQL + Prisma schema", "Пользователи, роли, задания, отчёты, комментарии, аналитические сущности", (51, 103, 145), "postgresql")
    node(690, 996, 504, 110, "Files & generated docs", "Локальные uploads, версии отчётов, DOCX, демонстрационные deliverables", GOLD, None, "DOC")
    node(1212, 996, 534, 110, "Docker Compose runtime", "web:3000, api:4000, db:5432, healthchecks, dev/prod-like startup", (36, 150, 237), "docker")

    # connectors
    overlay = Image.new("RGBA", image.size, (0, 0, 0, 0))
    cdraw = ImageDraw.Draw(overlay)
    connector_color = NAVY + (255,)
    for x in (386, 948, 1510):
        cdraw.line((x, 428, x, 544), fill=connector_color, width=8)
        cdraw.polygon([(x - 13, 544), (x + 13, 544), (x, 566)], fill=connector_color)
        cdraw.line((x, 654, x, 770), fill=connector_color, width=8)
        cdraw.polygon([(x - 13, 770), (x + 13, 770), (x, 792)], fill=connector_color)
        cdraw.line((x, 880, x, 996), fill=connector_color, width=8)
        cdraw.polygon([(x - 13, 996), (x + 13, 996), (x, 1018)], fill=connector_color)
    image.alpha_composite(overlay)

    draw = ImageDraw.Draw(image)
    draw.text(
        (152, 1158),
        "Схема подчёркивает, что красивый интерфейс здесь не изолирован: каждая пользовательская вкладка опирается на отдельный backend-контур, БД, генерацию документов и тестовый runtime.",
        fill=MUTED,
        font=load_font(18),
    )

    path.parent.mkdir(parents=True, exist_ok=True)
    image.convert("RGB").save(path, quality=95)


def build_deployment_topology(path: Path) -> None:
    image = create_canvas(1900, 1080)
    draw = ImageDraw.Draw(image)
    draw_header(draw, "Контур развёртывания и поставки артефактов", "Как локальный стенд, тесты и deliverables связаны между собой")

    draw_card(image, 92, 236, 1716, 752, fill=(255, 255, 255, 255), radius=36)
    draw = ImageDraw.Draw(image)
    draw_label_block(draw, 132, 278, "Local workstation / Docker Compose", "Контейнерный контур проекта и тестовый runtime", GOLD, width=1500)

    def service_card(x: int, y: int, w: int, h: int, title: str, subtitle: str, logo_name: str, accent: tuple[int, int, int]) -> None:
        add_shadow(image, (x, y, x + w, y + h), radius=30, blur=16, color=(18, 38, 74, 24))
        overlay = Image.new("RGBA", image.size, (0, 0, 0, 0))
        odraw = ImageDraw.Draw(overlay)
        rounded_rect(odraw, (x, y, x + w, y + h), fill=(250, 251, 254, 255), outline=(221, 229, 240, 255), width=2, radius=30)
        rounded_rect(odraw, (x + 28, y + 24, x + 96, y + 92), fill=accent + (25,), radius=22)
        image.alpha_composite(overlay)
        logo = Image.open(ensure_logo_png(logo_name, 180)).convert("RGBA")
        paste_contain(image, logo, (x + 36, y + 32, x + 88, y + 84))
        draw = ImageDraw.Draw(image)
        draw.text((x + 118, y + 26), title, fill=NAVY_DARK, font=load_font(26, title=True))
        multiline(draw, (x + 30, y + 98), subtitle, font=load_font(18), fill=MUTED, width=w - 60)

    service_card(168, 380, 360, 176, "web :3000", "Next.js UI, ролевые страницы, SaaS-dashboard, generator, mobile UX", "nextdotjs", NAVY)
    service_card(770, 380, 360, 176, "api :4000", "Express API, auth, reports, admin, notifications, realtime, AI/GOST", "express", (35, 40, 50))
    service_card(1370, 380, 330, 176, "db :5432", "PostgreSQL + Prisma schema, seed-данные и хранилище прикладовых сущностей", "postgresql", (51, 103, 145))

    service_card(220, 694, 320, 146, "Playwright E2E", "Реальные browser-сценарии student / teacher / admin / generator", "playwright", (45, 179, 86))
    service_card(750, 694, 410, 146, "Unit + Integration", "Vitest / Supertest, DTO validation, RBAC, загрузки файлов и API-контракты", "prisma", (49, 120, 198))
    service_card(1308, 694, 330, 146, "Deliverables", "DOCX-отчёт, PPTX-презентация, WEBM-демо-ролик", "docker", GOLD)

    overlay = Image.new("RGBA", image.size, (0, 0, 0, 0))
    cdraw = ImageDraw.Draw(overlay)
    for start, end in [((528, 468), (770, 468)), ((1130, 468), (1370, 468))]:
        cdraw.line((*start, *end), fill=NAVY + (255,), width=8)
        cdraw.polygon([(end[0] - 18, end[1] - 12), (end[0] - 18, end[1] + 12), end], fill=NAVY + (255,))
    for x, y2 in [(348, 694), (950, 694), (1534, 694)]:
        cdraw.line((x, 556, x, y2), fill=NAVY + (255,), width=8)
        cdraw.polygon([(x - 12, y2), (x + 12, y2), (x, y2 + 22)], fill=NAVY + (255,))
    image.alpha_composite(overlay)

    draw = ImageDraw.Draw(image)
    draw.text((132, 936), "Контур показывает воспроизводимость: проект можно поднять одной командой, прогнать тесты, пересобрать презентацию и отчёт, а затем сразу продемонстрировать всю цепочку на защите.", fill=MUTED, font=load_font(18))

    path.parent.mkdir(parents=True, exist_ok=True)
    image.convert("RGB").save(path, quality=95)


def build_gost_pipeline(path: Path) -> None:
    image = create_canvas(1900, 960)
    draw = ImageDraw.Draw(image)
    draw_header(draw, "Конвейер генерации отчёта по ГОСТ", "Сильная фича проекта: от исходного файла до структурированного DOCX")

    draw_card(image, 92, 242, 1716, 574, fill=(255, 255, 255, 255), radius=36)
    draw = ImageDraw.Draw(image)
    draw_label_block(draw, 132, 284, "Internal pipeline", "Управляемая, а не магическая цепочка обработки документа", GOLD, width=1500)

    steps = [
        ("01", "Загрузка", "PDF, DOCX, TXT или шаблон вуза"),
        ("02", "Извлечение", "PyMuPDF / DOCX parsing и очистка текста"),
        ("03", "Разбор", "Секции, warning-блоки, структура, источники"),
        ("04", "Редактирование", "Метаданные, титул, секции, комментарии"),
        ("05", "Генерация", "DOCX по ГОСТ и выпуск готового файла"),
    ]
    start_x = 144
    card_w = 292
    gap = 44
    y = 394
    for index, (num, title, desc) in enumerate(steps):
        x = start_x + index * (card_w + gap)
        add_shadow(image, (x, y, x + card_w, y + 248), radius=30, blur=18, color=(18, 38, 74, 24))
        overlay = Image.new("RGBA", image.size, (0, 0, 0, 0))
        odraw = ImageDraw.Draw(overlay)
        rounded_rect(odraw, (x, y, x + card_w, y + 248), fill=(251, 252, 255, 255), outline=(222, 230, 240, 255), width=2, radius=30)
        odraw.ellipse((x + 30, y + 24, x + 90, y + 84), fill=NAVY + (255,))
        image.alpha_composite(overlay)

        draw = ImageDraw.Draw(image)
        draw.text((x + 48, y + 39), num, fill=WHITE, font=load_font(20, title=True))
        draw.text((x + 30, y + 110), title, fill=NAVY_DARK, font=load_font(28, title=True))
        multiline(draw, (x + 30, y + 158), desc, font=load_font(18), fill=MUTED, width=card_w - 60)

        if index < len(steps) - 1:
            mid_y = y + 124
            start = x + card_w
            end = x + card_w + gap - 14
            draw.line((start, mid_y, end, mid_y), fill=NAVY, width=6)
            draw.polygon([(end - 14, mid_y - 11), (end - 14, mid_y + 11), (end + 8, mid_y)], fill=NAVY)

    draw = ImageDraw.Draw(image)
    draw.text((132, 854), "Пайплайн подчёркивает практическую ценность платформы: система не подменяет автора, а снимает с него рутину оформления, нормализует структуру и ускоряет подготовку готовой версии отчёта.", fill=MUTED, font=load_font(18))

    path.parent.mkdir(parents=True, exist_ok=True)
    image.convert("RGB").save(path, quality=95)


def generate_premium_visuals(output_dir: Path | None = None) -> None:
    target = output_dir or ASSETS_DIR
    ensure_dir(target)
    ensure_dir(TMP_LOGO_DIR)
    build_architecture_overview(target / "architecture-overview.png")
    build_technology_stack_board(target / "technology-stack-board.png")
    build_deployment_topology(target / "deployment-topology.png")
    build_gost_pipeline(target / "gost-pipeline.png")


if __name__ == "__main__":
    generate_premium_visuals()
