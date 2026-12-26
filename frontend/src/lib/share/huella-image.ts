// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { colors } from "@matias/design-tokens";
import { es, formatNumber } from "@matias/i18n";
import { brandFonts, canvasOf, drawLine, MATIAS_RATIO, matiasImage, toBlob, wrap, type Fonts } from "./canvas";
import { fingerprint, MAX_RINGS } from "./fingerprint";
import type { Art, Fact, Huella, HuellaKind } from "./huellas";

export const STORY = { width: 1080, height: 1920 } as const;
const MARGIN = 96;
const WIDTH = STORY.width - 2 * MARGIN;
const RIGHT = MARGIN + WIDTH;
/** Instagram pone sus botones arriba y abajo: entre 230 y 1610 va todo lo que hay que leer. */
const HEAD = 290;
const ART = { y: 400, height: 440 };
const PRINT = { y: 385, height: 590 };
const VALUE = 1060;
const FACTS = 1400;
const FOOT = 1510;
const FRAME = 40;

const { light, dark } = colors;
type Look = { bg: string; text: string; muted: string };
const NIGHT: Look = { bg: dark.bg, text: dark.text, muted: dark["text-muted"] };
const BLUE: Look = { bg: light.data, text: light["accent-contrast"], muted: light["surface-2"] };
const PAPER: Look = { bg: light.bg, text: light.text, muted: light["text-muted"] };
const LOOKS: Record<HuellaKind, Look> = { ROUTINE: NIGHT, PRINT: BLUE, WORKOUT: PAPER, BAR: NIGHT, WEEKS: PAPER, STRENGTH: BLUE, LIFT: NIGHT, SETS: PAPER, BODY: BLUE };

const CROSSINGS = 48;
const FILL_ALPHA = 0.14;
const FAINT_ALPHA = 0.28;

type Brush = { ctx: CanvasRenderingContext2D; look: Look; fonts: Fonts };
type Written = { size: number; x: number; y: number; font?: "serif" | "sans"; muted?: boolean; align?: CanvasTextAlign; color?: string };

function write({ ctx, look, fonts }: Brush, text: string, { size, x, y, font = "serif", muted, align = "left", color }: Written) {
  ctx.font = `${font === "serif" ? 500 : 400} ${size}px ${fonts[font]}`;
  ctx.fillStyle = color ?? (muted ? look.muted : look.text);
  ctx.textAlign = align;
  ctx.fillText(text, x, y);
  ctx.textAlign = "left";
}

function faint({ ctx }: Brush, alpha: number, paint: () => void) { ctx.globalAlpha = alpha; paint(); ctx.globalAlpha = 1; }
const dot = (ctx: CanvasRenderingContext2D, x: number, y: number, radius: number) => { ctx.beginPath(); ctx.arc(x, y, radius, 0, 2 * Math.PI); ctx.fill(); };
/** El tamaño más grande, hasta `size`, con el que el texto cabe en `width`. */
function fit({ ctx, fonts }: Brush, text: string, size: number, width: number) {
  ctx.font = `500 ${size}px ${fonts.serif}`;
  return Math.min(size, Math.floor((size * width) / ctx.measureText(text).width));
}

/** La correa de Matías: un cruce por entreno, y sigue como un hilo. Nadie más tiene la misma, y la imagen no lo explica (REQ-SHARE-3). */
function drawBraid(brush: Brush, crossings: number, y: number) {
  const { ctx, look } = brush;
  const step = WIDTH / CROSSINGS;
  const count = Math.min(crossings, CROSSINGS);
  const [tall, width] = [16, 5];
  faint(brush, FAINT_ALPHA, () => { ctx.fillStyle = look.text; ctx.fillRect(MARGIN + count * step, y - 1, WIDTH - count * step, 2); });
  ctx.lineCap = "butt";
  for (let i = 0; i < count; i += 1) {
    const x = MARGIN + i * step;
    // El cabo de arriba lleva un borde del color del fondo: así se ve cuál pasa por encima.
    for (const s of i % 2 === 0 ? [-1, 1] : [1, -1]) {
      ctx.beginPath();
      ctx.moveTo(x, y - (s * tall) / 2);
      ctx.bezierCurveTo(x + step / 2, y - (s * tall) / 2, x + step / 2, y + (s * tall) / 2, x + step, y + (s * tall) / 2);
      ctx.strokeStyle = look.bg; ctx.lineWidth = width + 5; ctx.stroke();
      ctx.strokeStyle = look.text; ctx.lineWidth = width; ctx.stroke();
    }
  }
}

function drawTrend(brush: Brush, { points, ends }: Extract<Art, { type: "line" }>) {
  const { ctx, look } = brush;
  const bottom = ART.y + ART.height;
  const box = { x: MARGIN, y: ART.y + 70, width: WIDTH - 24, height: ART.height - 150 };
  ctx.fillStyle = look.text;
  faint(brush, FAINT_ALPHA, () => { for (let i = 0; i < 4; i += 1) ctx.fillRect(MARGIN, ART.y + 70 + (i * (ART.height - 70)) / 3, WIDTH, 1.5); });
  ctx.lineWidth = 11; ctx.lineJoin = "round"; ctx.lineCap = "round"; ctx.strokeStyle = look.text;
  const end = drawLine(ctx, points, box);
  // El trazo sigue abierto: se cierra contra la base para darle cuerpo.
  ctx.lineTo(end.x, bottom); ctx.lineTo(MARGIN, bottom); ctx.closePath();
  faint(brush, FILL_ALPHA, () => ctx.fill());
  ctx.fillStyle = look.bg; dot(ctx, end.x, end.y, 30);
  ctx.fillStyle = look.text; dot(ctx, end.x, end.y, 20);
  if (!ends) return;
  write(brush, ends[0], { size: 40, x: MARGIN, y: ART.y + 26, muted: true });
  write(brush, ends[1], { size: 40, x: RIGHT, y: ART.y + 26, align: "right" });
}

function drawCalendar(brush: Brush, { weeks, most }: Extract<Art, { type: "calendar" }>) {
  const { ctx, look } = brush;
  const step = WIDTH / weeks.length;
  const top = ART.y + (ART.height - 7 * step) / 2;
  weeks.forEach((week, w) => week.forEach((day, d) => {
    if (day.kind === "future") return;
    const [x, y] = [MARGIN + (w + 0.5) * step, top + (d + 0.5) * step];
    ctx.fillStyle = look.text;
    if (day.kind !== "done") faint(brush, FAINT_ALPHA, () => dot(ctx, x, y, 5));
    // Más series, disco más grande: se lee igual en cualquier pantalla y sin depender del color.
    else dot(ctx, x, y, 12 + 12 * Math.min(1, day.sets / most));
  }));
}

function drawBars(brush: Brush, { bars }: Extract<Art, { type: "bars" }>) {
  const { ctx, look } = brush;
  const row = ART.height / Math.max(bars.length, 3);
  const top = ART.y + (ART.height - row * bars.length) / 2;
  const most = Math.max(...bars.map((b) => b.value));
  bars.forEach(({ label, value }, i) => {
    const y = top + i * row;
    write(brush, label, { size: fit(brush, label, 36, WIDTH - 160), x: MARGIN, y: y + 34 });
    write(brush, formatNumber(value), { size: 36, x: RIGHT, y: y + 34, align: "right" });
    const bar = (width: number) => { ctx.beginPath(); ctx.roundRect(MARGIN, y + 48, width, 16, 8); ctx.fill(); };
    ctx.fillStyle = look.text;
    faint(brush, FILL_ALPHA, () => bar(WIDTH));
    bar((WIDTH * value) / most);
  });
}

/** La semana entera, un día por línea. */
function drawWeek(brush: Brush, { days }: Extract<Art, { type: "week" }>, top: number) {
  const { ctx, look, fonts } = brush;
  const row = 80;
  days.forEach(({ letter, workout, text, count }, i) => {
    const y = top + i * row;
    ctx.fillStyle = look.text; ctx.strokeStyle = look.text; ctx.lineWidth = 2;
    if (workout) dot(ctx, MARGIN + 28, y, 28);
    else faint(brush, FAINT_ALPHA, () => { ctx.beginPath(); ctx.arc(MARGIN + 28, y, 27, 0, 2 * Math.PI); ctx.stroke(); });
    write(brush, letter, { size: 30, x: MARGIN + 28, y: y + 10, align: "center", ...(workout ? { color: look.bg } : { muted: true }) });
    ctx.font = `400 28px ${fonts.sans}`;
    const room = WIDTH - 110 - ctx.measureText(count).width;
    write(brush, text, { size: fit(brush, text, 38, room), x: MARGIN + 84, y: y + 13, muted: !workout });
    write(brush, count, { size: 28, x: RIGHT, y: y + 11, font: "sans", muted: true, align: "right" });
  });
}

function drawPrint(brush: Brush, { marks, seed }: Extract<Art, { type: "print" }>) {
  const { ctx, look } = brush;
  const steps = 240;
  const rings = fingerprint(marks, steps, MAX_RINGS, seed);
  const at = rings.map((ring) => ring.map((r, s) => ({ x: r * Math.cos((s / steps) * 2 * Math.PI), y: r * Math.sin((s / steps) * 2 * Math.PI) })));
  // Se centra lo dibujado y no su origen: quien solo entrena pierna la vería pegada a un borde.
  const [xs, ys] = [at.flat().map((p) => p.x), at.flat().map((p) => p.y)];
  const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const [height, y0] = [PRINT.height, PRINT.y];
  const scale = Math.min(WIDTH / (right - left), height / (bottom - top));
  ctx.strokeStyle = look.text; ctx.lineJoin = "round";
  at.forEach((ring, i) => {
    ctx.beginPath();
    ring.forEach((p, s) => { const [x, y] = [STORY.width / 2 + (p.x - (left + right) / 2) * scale, y0 + height / 2 + (p.y - (top + bottom) / 2) * scale]; if (s === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); });
    ctx.closePath();
    // El último anillo, el de hoy, va más marcado.
    ctx.lineWidth = i === rings.length - 1 ? 9 : 4.5;
    ctx.stroke();
  });
}

/** Alto de cada disco en la imagen, como en el gimnasio: del más grande al de 1,25. */
const PLATE_SIZES = { KG: [[25, 400, 46], [20, 400, 40], [15, 340, 36], [10, 280, 32], [5, 220, 26], [2.5, 170, 22], [0, 130, 18]], LB: [[45, 400, 44], [35, 340, 38], [25, 290, 34], [10, 230, 28], [5, 180, 24], [0, 140, 18]] } as const;

function drawBar(brush: Brush, { plates, unit }: Extract<Art, { type: "bar" }>) {
  const { ctx, look } = brush;
  const [cx, cy] = [STORY.width / 2, ART.y + ART.height / 2 + 10];
  const sizes = plates.map((p) => PLATE_SIZES[unit].find(([from]) => p >= from)!);
  const [collar, gap] = [190, 7];
  // Con muchos discos se angostan antes que salirse de la barra.
  const room = WIDTH / 2 - collar - 50;
  const thin = Math.min(1, room / sizes.reduce((total, [, , width]) => total + width + gap, 0));
  ctx.fillStyle = look.text;
  const block = (x: number, width: number, height: number, radius: number) => { ctx.beginPath(); ctx.roundRect(x, cy - height / 2, width, height, radius); ctx.fill(); };
  block(MARGIN, WIDTH, 14, 7);
  for (const side of [-1, 1]) {
    const place = (from: number, width: number, height: number, radius: number) => block(side === 1 ? cx + from : cx - from - width, width, height, radius);
    place(collar - 22, 18, 56, 5);
    let x = collar;
    for (const [, height, width] of sizes) { place(x, width * thin, height, 9); x += (width + gap) * thin; }
    place(x, 26, 40, 6);
  }
}

function drawFacts(brush: Brush, facts: Fact[]) {
  const { ctx, look } = brush;
  const column = WIDTH / 3;
  facts.forEach(({ value, label }, i) => {
    const x = MARGIN + i * column;
    if (i > 0) faint(brush, FAINT_ALPHA, () => { ctx.fillStyle = look.text; ctx.fillRect(x - 24, FACTS - 48, 2, 92); });
    write(brush, value, { size: 60, x, y: FACTS });
    write(brush, label, { size: 28, x, y: FACTS + 42, font: "sans", muted: true });
  });
}

function draw(huella: Huella, fonts: Fonts, matias: HTMLImageElement): HTMLCanvasElement {
  const look = LOOKS[huella.kind];
  const ctx = canvasOf(STORY.width, STORY.height);
  const brush: Brush = { ctx, look, fonts };
  ctx.fillStyle = look.bg;
  ctx.fillRect(0, 0, STORY.width, STORY.height);
  faint(brush, FAINT_ALPHA, () => { ctx.strokeStyle = look.text; ctx.lineWidth = 2; ctx.beginPath(); ctx.roundRect(FRAME, FRAME, STORY.width - 2 * FRAME, STORY.height - 2 * FRAME, 28); ctx.stroke(); });

  // La de la rutina lleva el nombre que le puso la persona.
  const heading = huella.kind === "ROUTINE" ? huella.phrase : es.share.huellas.names[huella.kind];
  write(brush, heading, { size: fit(brush, heading, 44, WIDTH - 400), x: MARGIN, y: HEAD });
  write(brush, huella.period, { size: 30, x: RIGHT, y: HEAD, font: "sans", muted: true, align: "right" });
  drawBraid(brush, huella.crossings, HEAD + 50);
  const { art } = huella;

  if (art.type === "week") {
    // Matías y una frase que no explica quién es: esa pregunta es la que abre la conversación.
    const face = 330;
    ctx.drawImage(matias, (STORY.width - face * MATIAS_RATIO) / 2, 375, face * MATIAS_RATIO, face);
    ctx.font = `500 108px ${fonts.serif}`;
    wrap(ctx, huella.value, 640).forEach((line, i) => write(brush, line, { size: 108, x: STORY.width / 2, y: 815 + i * 108, align: "center" }));
    drawWeek(brush, art, 1010);
    write(brush, es.app.name, { size: 44, x: STORY.width / 2, y: 1605, align: "center" });
    return ctx.canvas;
  }
  if (art.type === "print") {
    // El dibujo manda: la cifra acompaña.
    drawPrint(brush, art);
    write(brush, huella.value, { size: fit(brush, huella.value, 150, WIDTH), x: MARGIN - 4, y: PRINT.y + PRINT.height + 160 });
  } else {
    if (art.type === "bar") drawBar(brush, art);
    else if (art.type === "line") drawTrend(brush, art);
    else if (art.type === "calendar") drawCalendar(brush, art);
    else drawBars(brush, art);
    write(brush, huella.value, { size: fit(brush, huella.value, 230, WIDTH), x: MARGIN - 6, y: VALUE });
  }
  const print = art.type === "print";
  const size = print ? 48 : 58;
  ctx.font = `500 ${size}px ${fonts.serif}`;
  let y = print ? PRINT.y + PRINT.height + 238 : VALUE + 122;
  for (const line of wrap(ctx, huella.phrase, WIDTH)) { write(brush, line, { size, x: MARGIN, y }); y += size + 10; }
  if (huella.note) write(brush, huella.note, { size: 28, x: MARGIN, y: y - 14, font: "sans", muted: true });
  drawFacts(brush, huella.facts);

  // La firma: quién lleva la cuenta, sin decir qué es ni invitar a nadie.
  const face = 96;
  ctx.drawImage(matias, MARGIN, FOOT, face * MATIAS_RATIO, face);
  write(brush, es.app.name, { size: 40, x: MARGIN + face + 20, y: FOOT + 44 });
  write(brush, es.share.signature, { size: 30, x: MARGIN + face + 20, y: FOOT + 86, font: "sans", muted: true });
  return ctx.canvas;
}

export async function drawHuellas(huellas: Huella[]): Promise<File[]> {
  const [fonts, matias] = await Promise.all([brandFonts(), matiasImage()]);
  const files: File[] = [];
  // De una en una: seis lienzos de este tamaño a la vez no caben en un teléfono modesto.
  for (const h of huellas) files.push(new File([await toBlob(draw(h, fonts, matias), "image/png")], `matias-huella-${h.kind.toLowerCase()}.png`, { type: "image/png" }));
  return files;
}
