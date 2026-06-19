from __future__ import annotations

import json
import math
import sys
from pathlib import Path

from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt


ROOT = Path(__file__).resolve().parents[1]
DEFAULT_TEMPLATE = ROOT / "assets" / "gost-template.docx"
DEFAULT_GOST_PROFILE = {
    "font_name": "Times New Roman",
    "font_size": 14,
    "line_spacing": 1.5,
    "margins": {
        "top": 2.0,
        "bottom": 2.0,
        "left": 3.0,
        "right": 1.5,
    },
}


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


def reset_page_numbering(doc: Document, start: int = 1) -> None:
    sect_pr = doc.sections[0]._sectPr
    for node in sect_pr.findall(qn("w:pgNumType")):
        sect_pr.remove(node)
    pg_num = OxmlElement("w:pgNumType")
    pg_num.set(qn("w:start"), str(start))
    sect_pr.append(pg_num)


def ensure_section_margins(doc: Document, margins: dict[str, float]) -> None:
    for section in doc.sections:
        section.top_margin = Cm(margins.get("top", 2.0))
        section.bottom_margin = Cm(margins.get("bottom", 2.0))
        section.left_margin = Cm(margins.get("left", 3.0))
        section.right_margin = Cm(margins.get("right", 1.5))


def extract_profile(doc: Document, fallback: dict | None = None) -> dict:
    section = doc.sections[0]
    normal_style = None
    for style in doc.styles:
        if style.name == "Normal":
            normal_style = style
            break

    base_profile = json.loads(json.dumps(fallback or DEFAULT_GOST_PROFILE))
    font_name = base_profile["font_name"]
    font_size = base_profile["font_size"]
    line_spacing = base_profile["line_spacing"]

    if normal_style is not None:
        if getattr(normal_style.font, "name", None):
            font_name = normal_style.font.name
        if getattr(normal_style.font, "size", None):
            font_size = max(10, int(round(normal_style.font.size.pt)))
        if normal_style.paragraph_format.line_spacing:
            try:
                line_spacing = float(normal_style.paragraph_format.line_spacing)
            except Exception:
                line_spacing = 1.5

    return {
        "font_name": font_name,
        "font_size": font_size,
        "line_spacing": line_spacing,
        "margins": {
            "top": round(section.top_margin.cm, 2) or base_profile["margins"]["top"],
            "bottom": round(section.bottom_margin.cm, 2) or base_profile["margins"]["bottom"],
            "left": round(section.left_margin.cm, 2) or base_profile["margins"]["left"],
            "right": round(section.right_margin.cm, 2) or base_profile["margins"]["right"],
        },
    }


def apply_run_font(run, profile: dict, *, bold: bool = False, size: int | None = None) -> None:
    run.font.name = profile["font_name"]
    run.font.size = Pt(size or profile["font_size"])
    run.bold = bold


def add_paragraph(doc: Document, text: str, profile: dict, *, heading: bool = False, center: bool = False) -> None:
    style = style_name(doc, "Normal")
    paragraph = doc.add_paragraph(style=style)
    paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER if center else WD_ALIGN_PARAGRAPH.JUSTIFY
    paragraph.paragraph_format.first_line_indent = Cm(0) if heading or center else Cm(1.25)
    paragraph.paragraph_format.line_spacing = profile["line_spacing"]
    paragraph.paragraph_format.space_after = Pt(8 if heading else 6)
    paragraph.paragraph_format.space_before = Pt(6 if heading else 0)
    run = paragraph.add_run(text.strip())
    apply_run_font(run, profile, bold=heading, size=16 if heading else None)


def add_body_block(doc: Document, text: str, profile: dict) -> None:
    paragraphs = [item.strip() for item in text.split("\n") if item.strip()]
    for item in paragraphs:
        add_paragraph(doc, item, profile)


def add_title_page(doc: Document, metadata: dict, profile: dict) -> None:
    add_paragraph(doc, metadata.get("organization", "Университет ДПО"), profile, center=True)
    add_paragraph(doc, metadata.get("department", "Центр цифровых образовательных решений"), profile, center=True)

    doc.add_paragraph("")
    add_paragraph(doc, metadata.get("workType", "ОТЧЕТ"), profile, heading=True, center=True)
    add_paragraph(doc, metadata.get("reportTitle", "Итоговый отчет"), profile, heading=True, center=True)

    doc.add_paragraph("")
    details = [
        f"Дисциплина: {metadata.get('subjectName', 'Не указана')}",
        f"Студент: {metadata.get('studentFullName', 'Не указан')}",
        f"Группа: {metadata.get('groupName', 'Не указана')}",
        f"Преподаватель: {metadata.get('teacherFullName', 'Не указан')}",
    ]
    for line in details:
        add_paragraph(doc, line, profile, center=False)

    for _ in range(8):
        doc.add_paragraph("")

    add_paragraph(
        doc,
        f"{metadata.get('city', 'Москва')} — {metadata.get('year', '2026')}",
        profile,
        center=True,
    )
    doc.add_page_break()


def add_contents(doc: Document, sections: list[dict], profile: dict) -> None:
    add_paragraph(doc, "СОДЕРЖАНИЕ", profile, heading=True, center=True)
    page = 3
    for section in sections:
        title = section.get("title", "").strip()
        if not title:
            continue
        preview_pages = max(1, math.ceil(len(section.get("content", "")) / 2800))
        line = f"{title} ........................................ {page}"
        add_paragraph(doc, line, profile, center=False)
        page += preview_pages
    doc.add_page_break()


def add_reference_list(doc: Document, references: list[str], profile: dict) -> None:
    if not references:
        return
    add_paragraph(doc, "СПИСОК ИСПОЛЬЗОВАННЫХ ИСТОЧНИКОВ", profile, heading=True, center=False)
    for index, source in enumerate(references, start=1):
        add_paragraph(doc, f"{index}. {source}", profile, center=False)


def build_document(input_path: Path, output_path: Path) -> dict:
    payload = json.loads(input_path.read_text(encoding="utf-8"))
    metadata = payload.get("metadata", {})
    sections = payload.get("sections", [])
    references = payload.get("references", [])
    template_path_value = payload.get("templatePath")
    use_template_profile = bool(payload.get("useTemplateProfile"))

    template_path = Path(template_path_value) if template_path_value else DEFAULT_TEMPLATE
    if not template_path.exists() or template_path.suffix.lower() != ".docx":
        template_path = DEFAULT_TEMPLATE

    document = Document(str(template_path))
    profile = extract_profile(document, DEFAULT_GOST_PROFILE) if use_template_profile else dict(DEFAULT_GOST_PROFILE)
    clear_document(document)
    ensure_section_margins(document, profile["margins"])
    reset_page_numbering(document, 1)

    add_title_page(document, metadata, profile)
    add_contents(document, sections, profile)

    for section in sections:
        title = section.get("title", "").strip()
        content = section.get("content", "").strip()
        if title:
            add_paragraph(document, title, profile, heading=True, center=False)
        if content:
            add_body_block(document, content, profile)

    add_reference_list(document, references, profile)

    output_path.parent.mkdir(parents=True, exist_ok=True)
    document.save(str(output_path))

    return {
        "outputPath": str(output_path),
        "templateUsed": str(template_path),
        "profile": profile,
    }


def main() -> None:
    if len(sys.argv) < 3:
        raise SystemExit("Usage: gost_generate_report.py <input.json> <output.docx>")

    result = build_document(Path(sys.argv[1]), Path(sys.argv[2]))
    print(json.dumps(result, ensure_ascii=False))


if __name__ == "__main__":
    main()
