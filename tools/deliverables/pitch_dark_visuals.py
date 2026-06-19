from __future__ import annotations

import math
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

from premium_visuals import ensure_dir, ensure_logo_png, load_font, paste_contain


ROOT = Path(__file__).resolve().parents[2]
OUTPUT_DIR = ROOT / "deliverables" / "assets"

BG = (5, 8, 22, 255)
BG_SOFT = (11, 17, 36, 255)
CARD = (14, 22, 44, 240)
CARD_ALT = (17, 28, 52, 240)
CARD_EDGE = (48, 69, 112, 255)
TEXT = (237, 243, 255, 255)
MUTED = (148, 164, 197, 255)
BLUE = (76, 154, 255, 255)
BLUE_GLOW = (65, 154, 255, 120)
PURPLE = (140, 92, 255, 255)
PURPLE_GLOW = (140, 92, 255, 120)
GREEN = (34, 211, 143, 255)
GREEN_GLOW = (34, 211, 143, 120)
GRID = (27, 39, 71, 255)


def rgba(rgb: tuple[int, int, int, int], alpha: int) -> tuple[int, int, int, int]:
    return rgb[:3] + (alpha,)


def make_canvas(width: int, height: int) -> Image.Image:
    image = Image.new("RGBA", (width, height), BG)
    overlay = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)
    draw.rectangle((0, 0, width, height), fill=BG)
    image.alpha_composite(overlay)
    add_ambient_glow(image, (int(width * 0.16), int(height * 0.14)), (540, 420), BLUE_GLOW, 100)
    add_ambient_glow(image, (int(width * 0.82), int(height * 0.18)), (620, 480), PURPLE_GLOW, 120)
    add_ambient_glow(image, (int(width * 0.64), int(height * 0.78)), (720, 520), rgba(GREEN, 44), 140)
    add_grid(image)
    return image


def add_grid(image: Image.Image) -> None:
    overlay = Image.new("RGBA", image.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)
    width, height = image.size
    for x in range(0, width, 120):
        draw.line((x, 0, x, height), fill=rgba(GRID, 64), width=1)
    for y in range(0, height, 120):
        draw.line((0, y, width, y), fill=rgba(GRID, 64), width=1)
    image.alpha_composite(overlay)


def add_ambient_glow(image: Image.Image, center: tuple[int, int], size: tuple[int, int], color: tuple[int, int, int, int], blur: int) -> None:
    overlay = Image.new("RGBA", image.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)
    x, y = center
    w, h = size
    draw.ellipse((x - w // 2, y - h // 2, x + w // 2, y + h // 2), fill=color)
    overlay = overlay.filter(ImageFilter.GaussianBlur(blur))
    image.alpha_composite(overlay)


def rounded_card(image: Image.Image, box: tuple[int, int, int, int], *, fill=CARD, outline=rgba(CARD_EDGE, 220), radius: int = 34, shadow_alpha: int = 70) -> None:
    shadow = Image.new("RGBA", image.size, (0, 0, 0, 0))
    sdraw = ImageDraw.Draw(shadow)
    left, top, right, bottom = box
    sdraw.rounded_rectangle((left, top + 14, right, bottom + 14), radius=radius, fill=(5, 8, 18, shadow_alpha))
    shadow = shadow.filter(ImageFilter.GaussianBlur(26))
    image.alpha_composite(shadow)

    overlay = Image.new("RGBA", image.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)
    draw.rounded_rectangle(box, radius=radius, fill=fill, outline=outline, width=2)
    image.alpha_composite(overlay)


def draw_heading(draw: ImageDraw.ImageDraw, title: str, subtitle: str, *, x: int = 72, y: int = 56) -> None:
    draw.text((x, y), title, font=load_font(54, title=True), fill=TEXT)
    draw.text((x, y + 82), subtitle, font=load_font(21), fill=MUTED)
    draw.rounded_rectangle((x, y + 126, x + 176, y + 132), radius=3, fill=BLUE)


def draw_chip(draw: ImageDraw.ImageDraw, x: int, y: int, text: str, *, fill=rgba(BLUE, 36), outline=rgba(BLUE, 130), fg=TEXT) -> int:
    font = load_font(18)
    bbox = draw.textbbox((0, 0), text, font=font)
    w = bbox[2] - bbox[0] + 34
    draw.rounded_rectangle((x, y, x + w, y + 38), radius=19, fill=fill, outline=outline, width=1)
    draw.text((x + 17, y + 8), text, font=font, fill=fg)
    return w


def multiline(draw: ImageDraw.ImageDraw, box: tuple[int, int, int, int], text: str, *, font, fill, line_gap: int = 8) -> None:
    x, y, w, _ = box
    words = text.split()
    lines: list[str] = []
    current = ""
    for word in words:
      test = f"{current} {word}".strip()
      if draw.textbbox((0, 0), test, font=font)[2] <= w:
          current = test
      else:
          if current:
              lines.append(current)
          current = word
    if current:
        lines.append(current)
    draw.multiline_text((x, y), "\n".join(lines), font=font, fill=fill, spacing=line_gap)


def draw_logo_badge(image: Image.Image, name: str, box: tuple[int, int, int, int], *, accent: tuple[int, int, int, int]) -> None:
    overlay = Image.new("RGBA", image.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)
    draw.rounded_rectangle(box, radius=22, fill=rgba(accent, 28), outline=rgba(accent, 80), width=1)
    image.alpha_composite(overlay)
    logo = Image.open(ensure_logo_png(name, 240)).convert("RGBA")
    paste_contain(image, logo, (box[0] + 20, box[1] + 18, box[2] - 20, box[3] - 18))


def build_hero_network(path: Path) -> None:
    image = make_canvas(1600, 900)
    draw = ImageDraw.Draw(image)

    nodes = [
        ((360, 420), BLUE, "Student"),
        ((800, 250), PURPLE, "Teacher"),
        ((1160, 500), GREEN, "Admin"),
    ]
    overlay = Image.new("RGBA", image.size, (0, 0, 0, 0))
    ldraw = ImageDraw.Draw(overlay)
    for start, end in [((360, 420), (800, 250)), ((800, 250), (1160, 500)), ((360, 420), (1160, 500))]:
        ldraw.line((*start, *end), fill=rgba(BLUE, 120), width=6)
    image.alpha_composite(overlay.filter(ImageFilter.GaussianBlur(4)))

    for (x, y), color, label in nodes:
        add_ambient_glow(image, (x, y), (220, 220), rgba(color, 120), 36)
        overlay = Image.new("RGBA", image.size, (0, 0, 0, 0))
        cdraw = ImageDraw.Draw(overlay)
        cdraw.ellipse((x - 62, y - 62, x + 62, y + 62), fill=rgba(color, 40), outline=rgba(color, 200), width=3)
        cdraw.ellipse((x - 34, y - 34, x + 34, y + 34), fill=color)
        image.alpha_composite(overlay)
        draw = ImageDraw.Draw(image)
        bbox = draw.textbbox((0, 0), label, font=load_font(22, title=True))
        draw.text((x - (bbox[2] - bbox[0]) // 2, y + 86), label, font=load_font(22, title=True), fill=TEXT)

    draw.text((92, 82), "Three roles. One ecosystem.", font=load_font(44, title=True), fill=TEXT)
    draw.text((92, 146), "Абстрактная сеть ролей, связанных единым цифровым контуром.", font=load_font(22), fill=MUTED)

    path.parent.mkdir(parents=True, exist_ok=True)
    image.convert("RGB").save(path, quality=95)


def build_problem_dark(path: Path) -> None:
    image = make_canvas(1800, 1040)
    draw = ImageDraw.Draw(image)
    draw_heading(draw, "Chaos map", "Три зоны боли, сходящиеся в один системный разрыв")
    rounded_card(image, (74, 196, 1726, 932), fill=rgba(BG_SOFT, 220))

    roles = [
        ((250, 404), BLUE, "Students", "Дедлайны, задания и комментарии разбросаны по чатам и письмам."),
        ((904, 280), PURPLE, "Teachers", "Сотни файлов и ручная проверка без единой review-очереди."),
        ((1450, 468), GREEN, "Admin", "Нет прозрачной аналитики и управленческого контроля потока."),
    ]

    overlay = Image.new("RGBA", image.size, (0, 0, 0, 0))
    ldraw = ImageDraw.Draw(overlay)
    center = (930, 562)
    for (x, y), color, _, _ in roles:
        ldraw.line((x, y, center[0], center[1]), fill=rgba(color, 130), width=6)
    image.alpha_composite(overlay.filter(ImageFilter.GaussianBlur(2)))

    for (x, y), color, title, desc in roles:
        rounded_card(image, (x - 170, y - 94, x + 170, y + 94), fill=rgba(CARD_ALT, 235), outline=rgba(color, 150), radius=28)
        add_ambient_glow(image, (x, y - 6), (160, 120), rgba(color, 82), 24)
        draw = ImageDraw.Draw(image)
        draw.text((x - 132, y - 54), title, font=load_font(28, title=True), fill=TEXT)
        multiline(draw, (x - 132, y - 8, 264, 80), desc, font=load_font(18), fill=MUTED)

    add_ambient_glow(image, center, (380, 280), rgba(PURPLE, 100), 42)
    add_ambient_glow(image, center, (300, 220), rgba(BLUE, 60), 36)
    rounded_card(image, (688, 454, 1172, 672), fill=rgba((22, 18, 44, 255), 240), outline=rgba(PURPLE, 170), radius=36)
    draw = ImageDraw.Draw(image)
    draw.text((764, 506), "System gap", font=load_font(42, title=True), fill=TEXT)
    multiline(
        draw,
        (764, 566, 326, 86),
        "Нет единой экосистемы, которая связывает подготовку, сдачу, проверку и управленческую аналитику.",
        font=load_font(20),
        fill=MUTED,
    )

    path.parent.mkdir(parents=True, exist_ok=True)
    image.convert("RGB").save(path, quality=95)


def build_evolution_dark(path: Path) -> None:
    image = make_canvas(1800, 1000)
    draw = ImageDraw.Draw(image)
    draw_heading(draw, "Product evolution", "Как идея upload-сервиса выросла до платформы")
    rounded_card(image, (74, 196, 1726, 904), fill=rgba(BG_SOFT, 220))

    stages = [
        ("01", "Upload", "Базовая загрузка файлов и CRUD"),
        ("02", "Roles", "Student / Teacher / Admin UX"),
        ("03", "Logic", "Статусы, review, дедлайны, комментарии"),
        ("04", "Platform", "AI, ГОСТ, realtime, CRM, analytics"),
    ]
    xs = [156, 560, 964, 1368]
    overlay = Image.new("RGBA", image.size, (0, 0, 0, 0))
    cdraw = ImageDraw.Draw(overlay)
    for i in range(3):
        cdraw.line((xs[i] + 108, 520, xs[i + 1] - 108, 520), fill=rgba(BLUE, 160), width=6)
    image.alpha_composite(overlay.filter(ImageFilter.GaussianBlur(1)))

    accents = [BLUE, PURPLE, GREEN, BLUE]
    for x, (num, title, desc), accent in zip(xs, stages, accents):
        rounded_card(image, (x - 120, 386, x + 120, 656), fill=rgba(CARD_ALT, 238), outline=rgba(accent, 150), radius=30)
        add_ambient_glow(image, (x, 454), (120, 120), rgba(accent, 88), 18)
        draw = ImageDraw.Draw(image)
        draw.text((x - 88, 418), num, font=load_font(20), fill=MUTED)
        draw.text((x - 88, 458), title, font=load_font(30, title=True), fill=TEXT)
        multiline(draw, (x - 88, 516, 176, 90), desc, font=load_font(18), fill=MUTED)
    draw = ImageDraw.Draw(image)
    draw.text((140, 748), "Важный сдвиг: продукт начал проектироваться не вокруг хранения файлов, а вокруг жизненного цикла отчёта и ролей пользователей.", font=load_font(22), fill=MUTED)

    path.parent.mkdir(parents=True, exist_ok=True)
    image.convert("RGB").save(path, quality=95)


def build_architecture_dark(path: Path) -> None:
    image = make_canvas(1800, 1080)
    draw = ImageDraw.Draw(image)
    draw_heading(draw, "Единый механизм платформы", "Три UX-слоя опираются на общий API, события и единую модель данных")

    rounded_card(image, (74, 190, 1726, 980), fill=rgba(BG_SOFT, 220))
    draw = ImageDraw.Draw(image)

    layer_titles = [
        ("Student UI", 240, BLUE),
        ("Teacher UI", 392, PURPLE),
        ("Admin UI", 544, GREEN),
    ]
    for title, y, accent in layer_titles:
        rounded_card(image, (120, y, 540, y + 116), fill=rgba(CARD_ALT, 230), outline=rgba(accent, 120), radius=28)
        draw = ImageDraw.Draw(image)
        draw.text((156, y + 20), title, font=load_font(28, title=True), fill=TEXT)
        desc = {
            "Student UI": "dashboard, задания, отчёты, календарь, уведомления, generator",
            "Teacher UI": "review center, карточка отчёта, комментарии, статусы",
            "Admin UI": "CRM, пользователи, группы, дисциплины, дедлайны, аналитика",
        }[title]
        draw.text((156, y + 62), desc, font=load_font(18), fill=MUTED)

    rounded_card(image, (760, 310, 1080, 540), fill=rgba((18, 35, 72, 255), 235), outline=rgba(BLUE, 180), radius=34)
    draw = ImageDraw.Draw(image)
    draw.text((842, 362), "Unified API", font=load_font(34, title=True), fill=TEXT)
    draw.text((826, 416), "Auth · Reports · Tasks · Files · Notifications · Analytics", font=load_font(18), fill=MUTED)

    rounded_card(image, (1200, 286, 1640, 564), fill=rgba((13, 22, 38, 255), 235), outline=rgba(PURPLE, 150), radius=34)
    draw = ImageDraw.Draw(image)
    draw.text((1278, 350), "Shared Data Core", font=load_font(34, title=True), fill=TEXT)
    draw.text((1242, 408), "PostgreSQL · Prisma · report versions · comments · deadlines", font=load_font(18), fill=MUTED)
    draw.text((1242, 448), "realtime events · generated DOCX · uploads", font=load_font(18), fill=MUTED)

    overlay = Image.new("RGBA", image.size, (0, 0, 0, 0))
    cdraw = ImageDraw.Draw(overlay)
    for y in (298, 450, 602):
        cdraw.line((660, y, 760, 425), fill=rgba(BLUE, 180), width=5)
        cdraw.line((1080, 425, 1200, 425), fill=rgba(PURPLE, 180), width=5)
    image.alpha_composite(overlay.filter(ImageFilter.GaussianBlur(1)))

    path.parent.mkdir(parents=True, exist_ok=True)
    image.convert("RGB").save(path, quality=95)


def build_stack_dark(path: Path) -> None:
    image = make_canvas(1800, 1080)
    draw = ImageDraw.Draw(image)
    draw_heading(draw, "Инженерный фундамент", "Стек выбран не ради хайпа, а ради скорости, безопасности и масштабируемости")

    cards = [
        (74, 202, 398, 296, "Frontend", "Next.js + Tailwind CSS", "Маршрутизация, App Router, адаптивный UI и SaaS-интерфейсы", "nextdotjs", BLUE),
        (500, 202, 398, 296, "Backend", "Express.js + Prisma ORM", "REST API, бизнес-логика, доступы, типизированная работа с данными", "express", PURPLE),
        (926, 202, 398, 296, "Database", "PostgreSQL", "Единая модель данных, связи ролей, отчётов, заданий и комментариев", "postgresql", GREEN),
        (1352, 202, 374, 296, "QA & Ops", "Docker Compose + Playwright", "Воспроизводимый запуск, интеграционные и сквозные сценарии", "playwright", BLUE),
    ]

    for x, y, w, h, kicker, title, desc, logo, accent in cards:
        rounded_card(image, (x, y, x + w, y + h), fill=rgba(CARD_ALT, 228), outline=rgba(accent, 120), radius=32)
        draw = ImageDraw.Draw(image)
        draw_chip(draw, x + 26, y + 24, kicker, fill=rgba(accent, 34), outline=rgba(accent, 100))
        draw.text((x + 26, y + 82), title, font=load_font(30, title=True), fill=TEXT)
        multiline(draw, (x + 26, y + 136, w - 52, h - 150), desc, font=load_font(19), fill=MUTED)
        draw_logo_badge(image, logo, (x + w - 124, y + 26, x + w - 26, y + 124), accent=accent)

    path.parent.mkdir(parents=True, exist_ok=True)
    image.convert("RGB").save(path, quality=95)


def build_gost_dark(path: Path) -> None:
    image = make_canvas(1800, 940)
    draw = ImageDraw.Draw(image)
    draw_heading(draw, "ГОСТ-пайплайн", "От черновика и шаблона вуза до готового DOCX в одном управляемом потоке")
    rounded_card(image, (74, 204, 1726, 820), fill=rgba(BG_SOFT, 228))
    steps = [
        ("Source", "Загрузка текста, PDF, DOCX или шаблона"),
        ("Parse", "Извлечение текста и очистка структуры"),
        ("AI", "Rule-based и AI-анализ секций"),
        ("Edit", "Редактирование метаданных и разделов"),
        ("Build", "Сборка итогового DOCX по ГОСТ"),
    ]
    start_x = 128
    gap = 42
    width = 286
    y = 352
    for index, (title, desc) in enumerate(steps):
        x = start_x + index * (width + gap)
        accent = [BLUE, PURPLE, GREEN, BLUE, PURPLE][index]
        rounded_card(image, (x, y, x + width, y + 232), fill=rgba(CARD_ALT, 232), outline=rgba(accent, 120), radius=30)
        add_ambient_glow(image, (x + width // 2, y + 92), (110, 110), rgba(accent, 88), 16)
        draw = ImageDraw.Draw(image)
        draw.text((x + 28, y + 34), title, font=load_font(30, title=True), fill=TEXT)
        multiline(draw, (x + 28, y + 92, width - 56, 120), desc, font=load_font(18), fill=MUTED)
        if index < len(steps) - 1:
            arrow_x = x + width
            draw.line((arrow_x + 10, y + 116, arrow_x + gap - 18, y + 116), fill=accent, width=5)
            draw.polygon(
                [(arrow_x + gap - 30, y + 104), (arrow_x + gap - 30, y + 128), (arrow_x + gap - 12, y + 116)],
                fill=accent,
            )

    path.parent.mkdir(parents=True, exist_ok=True)
    image.convert("RGB").save(path, quality=95)


def build_realtime_flow_dark(path: Path) -> None:
    image = make_canvas(1800, 940)
    draw = ImageDraw.Draw(image)
    draw_heading(draw, "Realtime & insight mesh", "Как статусы, AI и уведомления создают ощущение живой системы")
    rounded_card(image, (74, 200, 1726, 846), fill=rgba(BG_SOFT, 220))

    items = [
        ((224, 462), BLUE, "Student action", "Загрузка или повторная отправка отчёта"),
        ((618, 462), PURPLE, "AI analysis", "Rule-based и AI-подсказки по структуре"),
        ((1012, 462), GREEN, "Review event", "Решение преподавателя и смена статуса"),
        ((1406, 462), BLUE, "Live feedback", "Уведомление и обновление интерфейса без reload"),
    ]

    overlay = Image.new("RGBA", image.size, (0, 0, 0, 0))
    cdraw = ImageDraw.Draw(overlay)
    for i in range(3):
        cdraw.line((items[i][0][0] + 124, 462, items[i + 1][0][0] - 124, 462), fill=rgba(BLUE, 170), width=6)
        cdraw.polygon(
            [(items[i + 1][0][0] - 134, 450), (items[i + 1][0][0] - 134, 474), (items[i + 1][0][0] - 112, 462)],
            fill=rgba(BLUE, 190),
        )
    image.alpha_composite(overlay.filter(ImageFilter.GaussianBlur(1)))

    for (x, y), accent, title, desc in items:
        rounded_card(image, (x - 124, y - 106, x + 124, y + 106), fill=rgba(CARD_ALT, 238), outline=rgba(accent, 150), radius=30)
        add_ambient_glow(image, (x, y - 22), (120, 120), rgba(accent, 88), 18)
        draw = ImageDraw.Draw(image)
        draw.text((x - 92, y - 62), title, font=load_font(26, title=True), fill=TEXT)
        multiline(draw, (x - 92, y - 10, 184, 84), desc, font=load_font(17), fill=MUTED)

    path.parent.mkdir(parents=True, exist_ok=True)
    image.convert("RGB").save(path, quality=95)


def build_roadmap_dark(path: Path) -> None:
    image = make_canvas(1800, 980)
    draw = ImageDraw.Draw(image)
    draw_heading(draw, "Scale roadmap", "Следующие шаги развития платформы")
    rounded_card(image, (74, 206, 1726, 880), fill=rgba(BG_SOFT, 220))

    columns = [
        (132, BLUE, "Now", "Full-stack core", ["roles & UX", "AI / ГОСТ", "analytics", "autotests"]),
        (700, PURPLE, "Next", "LMS integration", ["Moodle sync", "discipline import", "identity bridge", "event webhooks"]),
        (1268, GREEN, "Future", "Ecosystem scale", ["antiplagiarism", "PWA mobile", "advisor dashboards", "multi-campus rollout"]),
    ]

    for x, accent, kicker, title, bullets in columns:
        rounded_card(image, (x, 316, x + 400, 470), fill=rgba(CARD_ALT, 236), outline=rgba(accent, 150), radius=30)
        draw = ImageDraw.Draw(image)
        draw_chip(draw, x + 28, 344, kicker, fill=rgba(accent, 40), outline=rgba(accent, 120))
        draw.text((x + 28, 398), title, font=load_font(34, title=True), fill=TEXT)
        bullet_y = 470
        for bullet in bullets:
            draw.rounded_rectangle((x + 30, bullet_y + 10, x + 42, bullet_y + 22), radius=6, fill=accent)
            draw.text((x + 58, bullet_y), bullet, font=load_font(20), fill=MUTED)
            bullet_y += 58

    overlay = Image.new("RGBA", image.size, (0, 0, 0, 0))
    cdraw = ImageDraw.Draw(overlay)
    for start, end, color in [((532, 552), (700, 552), BLUE), ((1100, 552), (1268, 552), PURPLE)]:
        cdraw.line((*start, *end), fill=rgba(color, 170), width=6)
        cdraw.polygon([(end[0] - 22, end[1] - 12), (end[0] - 22, end[1] + 12), end], fill=rgba(color, 190))
    image.alpha_composite(overlay.filter(ImageFilter.GaussianBlur(1)))

    path.parent.mkdir(parents=True, exist_ok=True)
    image.convert("RGB").save(path, quality=95)


def build_reliability_dark(path: Path) -> None:
    image = make_canvas(1200, 900)
    draw = ImageDraw.Draw(image)
    add_ambient_glow(image, (600, 350), (420, 420), rgba(GREEN, 90), 50)

    shield = Image.new("RGBA", image.size, (0, 0, 0, 0))
    sdraw = ImageDraw.Draw(shield)
    points = [(600, 140), (840, 220), (792, 570), (600, 740), (408, 570), (360, 220)]
    sdraw.polygon(points, fill=rgba((18, 34, 56, 255), 240), outline=rgba(GREEN, 220))
    sdraw.polygon([(600, 220), (748, 272), (722, 520), (600, 628), (478, 520), (452, 272)], fill=rgba(GREEN, 34))
    image.alpha_composite(shield)

    cdraw = ImageDraw.Draw(image)
    cdraw.line((512, 412, 570, 470), fill=GREEN, width=22)
    cdraw.line((570, 470, 706, 336), fill=GREEN, width=22)
    cdraw.text((426, 66), "Engineering-grade reliability", font=load_font(42, title=True), fill=TEXT)
    cdraw.text((334, 782), "Autotests, сценарное покрытие и воспроизводимый demo-контур", font=load_font(22), fill=MUTED)

    path.parent.mkdir(parents=True, exist_ok=True)
    image.convert("RGB").save(path, quality=95)


def generate_pitch_dark_visuals(output_dir: Path | None = None) -> None:
    target = output_dir or OUTPUT_DIR
    ensure_dir(target)
    build_hero_network(target / "pitch-hero-network.png")
    build_problem_dark(target / "pitch-problem-dark.png")
    build_evolution_dark(target / "pitch-evolution-dark.png")
    build_architecture_dark(target / "pitch-architecture-dark.png")
    build_stack_dark(target / "pitch-stack-dark.png")
    build_gost_dark(target / "pitch-gost-dark.png")
    build_realtime_flow_dark(target / "pitch-realtime-flow-dark.png")
    build_roadmap_dark(target / "pitch-roadmap-dark.png")
    build_reliability_dark(target / "pitch-reliability-dark.png")


if __name__ == "__main__":
    generate_pitch_dark_visuals()
