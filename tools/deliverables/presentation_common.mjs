export const COLORS = {
  bg: "#050816",
  bgSoft: "#0B1224",
  panel: "#0E162C",
  panelAlt: "#111B34",
  panelSoft: "#121F3D",
  line: "#243659",
  lineSoft: "#1A2743",
  text: "#EEF4FF",
  muted: "#93A3C2",
  blue: "#4DA3FF",
  purple: "#8B5CFF",
  green: "#22C55E",
  red: "#F87171",
  amber: "#F5B547",
  white: "#FFFFFF",
};

export function addFooter(slide, ctx, pageNumber) {
  ctx.addText(slide, {
    text: "PFR Platform",
    x: 34,
    y: 682,
    w: 220,
    h: 16,
    fontSize: 10,
    color: COLORS.muted,
    valign: "middle",
    face: ctx.fonts.body,
  });
  ctx.addShape(slide, {
    x: 1206,
    y: 676,
    w: 1,
    h: 28,
    fill: COLORS.line,
    line: ctx.line("transparent", 0),
  });
  ctx.addText(slide, {
    text: `${String(pageNumber).padStart(2, "0")}`,
    x: 1214,
    y: 682,
    w: 26,
    h: 16,
    fontSize: 10,
    color: COLORS.muted,
    align: "right",
    face: ctx.fonts.body,
  });
}

function addAmbient(slide, ctx) {
  ctx.addShape(slide, {
    geometry: "ellipse",
    x: -80,
    y: -60,
    w: 420,
    h: 300,
    fill: "#10234A",
    line: ctx.line("transparent", 0),
  });
  ctx.addShape(slide, {
    geometry: "ellipse",
    x: 944,
    y: -90,
    w: 430,
    h: 340,
    fill: "#2A1750",
    line: ctx.line("transparent", 0),
  });
  ctx.addShape(slide, {
    geometry: "ellipse",
    x: 886,
    y: 518,
    w: 360,
    h: 260,
    fill: "#102A52",
    line: ctx.line("transparent", 0),
  });
}

export function createBaseSlide(presentation, ctx, { title, subtitle, pageNumber }) {
  const slide = presentation.slides.add();
  slide.background.fill = COLORS.bg;
  addAmbient(slide, ctx);
  ctx.addText(slide, {
    text: title,
    x: 42,
    y: 24,
    w: 980,
    h: 68,
    fontSize: 28,
    bold: true,
    color: COLORS.text,
    face: ctx.fonts.title,
  });
  if (subtitle) {
    ctx.addShape(slide, {
      x: 44,
      y: 98,
      w: 150,
      h: 3,
      fill: COLORS.blue,
      line: ctx.line("transparent", 0),
    });
    ctx.addText(slide, {
      text: subtitle,
      x: 44,
      y: 110,
      w: 720,
      h: 26,
      fontSize: 14,
      color: COLORS.muted,
      face: ctx.fonts.body,
    });
  }
  addFooter(slide, ctx, pageNumber);
  return slide;
}

export async function createCoverSlide(presentation, ctx, { title, subtitle, tags = [], heroPath, pageNumber }) {
  const slide = presentation.slides.add();
  slide.background.fill = COLORS.bg;
  addAmbient(slide, ctx);

  ctx.addShape(slide, {
    x: 48,
    y: 84,
    w: 510,
    h: 554,
    fill: COLORS.panel,
    line: ctx.line(COLORS.line, 1),
    shadow: "shadow-sm",
    borderRadius: "rounded-2xl",
  });

  ctx.addText(slide, {
    text: title,
    x: 82,
    y: 128,
    w: 420,
    h: 170,
    fontSize: 34,
    bold: true,
    color: COLORS.text,
    face: ctx.fonts.title,
  });
  ctx.addText(slide, {
    text: subtitle,
    x: 84,
    y: 320,
    w: 390,
    h: 96,
    fontSize: 17,
    color: COLORS.muted,
    face: ctx.fonts.body,
  });

  let chipX = 82;
  let chipY = 472;
  for (const tag of tags) {
    const width = 120 + Math.min(tag.length * 5, 82);
    ctx.addShape(slide, {
      x: chipX,
      y: chipY,
      w: width,
      h: 34,
      fill: COLORS.panelSoft,
      line: ctx.line(COLORS.line, 1),
      borderRadius: "rounded-full",
    });
    ctx.addText(slide, {
      text: tag,
      x: chipX + 16,
      y: chipY + 8,
      w: width - 32,
      h: 18,
      fontSize: 11,
      color: COLORS.text,
      face: ctx.fonts.body,
    });
    chipX += width + 12;
    if (chipX > 430) {
      chipX = 82;
      chipY += 44;
    }
  }

  if (heroPath) {
    ctx.addShape(slide, {
      x: 596,
      y: 80,
      w: 626,
      h: 560,
      fill: COLORS.panel,
      line: ctx.line(COLORS.line, 1),
      shadow: "shadow-sm",
      borderRadius: "rounded-2xl",
    });
    ctx.addShape(slide, {
      x: 618,
      y: 104,
      w: 582,
      h: 516,
      fill: COLORS.bgSoft,
      line: ctx.line(COLORS.lineSoft, 1),
      borderRadius: "rounded-xl",
    });
    await ctx.addImage(slide, {
      path: heroPath,
      x: 626,
      y: 112,
      w: 566,
      h: 500,
      fit: "contain",
      alt: "Hero visual",
      borderRadius: "rounded-xl",
    });
  }

  addFooter(slide, ctx, pageNumber);
  return slide;
}

export function addCard(slide, ctx, { x, y, w, h, title, body, accent = COLORS.blue, fill = COLORS.panelAlt, titleSize = 18, bodySize = 13 }) {
  ctx.addShape(slide, {
    x,
    y,
    w,
    h,
    fill,
    line: ctx.line(COLORS.line, 1),
    shadow: "shadow-sm",
    borderRadius: "rounded-2xl",
  });
  ctx.addShape(slide, {
    x: x + 18,
    y: y + 20,
    w: 8,
    h: 42,
    fill: accent,
    line: ctx.line("transparent", 0),
    borderRadius: "rounded-full",
  });
  ctx.addText(slide, {
    text: title,
    x: x + 38,
    y: y + 18,
    w: w - 56,
    h: 30,
    fontSize: titleSize,
    bold: true,
    color: COLORS.text,
    face: ctx.fonts.title,
  });
  ctx.addText(slide, {
    text: body,
    x: x + 20,
    y: y + 66,
    w: w - 40,
    h: h - 84,
    fontSize: bodySize,
    color: COLORS.muted,
    face: ctx.fonts.body,
  });
}

export function addMetric(slide, ctx, { x, y, w, h, value, label, accent = COLORS.blue }) {
  ctx.addShape(slide, {
    x,
    y,
    w,
    h,
    fill: COLORS.panelSoft,
    line: ctx.line(COLORS.line, 1),
    shadow: "shadow-sm",
    borderRadius: "rounded-2xl",
  });
  ctx.addShape(slide, {
    x: x + 18,
    y: y + 18,
    w: 42,
    h: 6,
    fill: accent,
    line: ctx.line("transparent", 0),
    borderRadius: "rounded-full",
  });
  ctx.addText(slide, {
    text: value,
    x: x + 18,
    y: y + 34,
    w: w - 36,
    h: 30,
    fontSize: 26,
    bold: true,
    color: COLORS.text,
    face: ctx.fonts.title,
  });
  ctx.addText(slide, {
    text: label,
    x: x + 18,
    y: y + 66,
    w: w - 36,
    h: 26,
    fontSize: 12,
    color: COLORS.muted,
    face: ctx.fonts.body,
  });
}

export async function addScreenshot(slide, ctx, { path, x, y, w, h, title, note, frame = true }) {
  ctx.addShape(slide, {
    x,
    y,
    w,
    h,
    fill: COLORS.panel,
    line: ctx.line(COLORS.line, 1),
    shadow: "shadow-sm",
    borderRadius: "rounded-2xl",
  });
  if (frame) {
    ctx.addShape(slide, {
      x: x + 12,
      y: y + 12,
      w: w - 24,
      h: h - 60,
      fill: COLORS.bgSoft,
      line: ctx.line(COLORS.lineSoft, 1),
      borderRadius: "rounded-xl",
    });
  }
  await ctx.addImage(slide, {
    path,
    x: x + 18,
    y: y + 18,
    w: w - 36,
    h: h - 78,
    fit: "contain",
    alt: title,
    borderRadius: "rounded-xl",
  });
  ctx.addText(slide, {
    text: title,
    x: x + 18,
    y: y + h - 48,
    w: w - 36,
    h: 18,
    fontSize: 12,
    bold: true,
    color: COLORS.text,
    face: ctx.fonts.title,
  });
  if (note) {
    ctx.addText(slide, {
      text: note,
      x: x + 18,
      y: y + h - 28,
      w: w - 36,
      h: 16,
      fontSize: 9,
      color: COLORS.muted,
      face: ctx.fonts.body,
    });
  }
}
