// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { colors } from "@matias/design-tokens";
import { es, formatNumber } from "@matias/i18n";
import { brandFonts, canvasOf, drawLine, MATIAS_RATIO, matiasImage, toBlob, wrap, type Fonts } from "./canvas";
import { plateScale } from "../plate-size";
import { readTheme, type Theme } from "../theme";
import { PAW, pawPrint, type Shape } from "./paw-print";
import { pawTrail, type Step } from "./trail";
import type { Art, Huella, HuellaKind } from "./huellas";

export const STORY = { width: 1080, height: 1920 } as const;
const MARGIN = 96;
const WIDTH = STORY.width - 2 * MARGIN;
const RIGHT = MARGIN + WIDTH;
/** Instagram puede tapar unos 250 px arriba y abajo: ahí solo quedan la firma y los dibujos que llegan al borde. */
const HEAD = 260;
const SIGN = 1760;

const { light, dark } = colors;
type Look = { bg: string; text: string; muted: string };
const NIGHT: Look = { bg: dark.bg, text: dark.text, muted: dark["text-muted"] };
const PAPER: Look = { bg: light.bg, text: light.text, muted: light["text-muted"] };
/** Las que van con el color contrario al tema: así se alternan en el orden en que aparecen. Sin azul: aquí manda el dibujo. */
const OPPOSITE: ReadonlySet<HuellaKind> = new Set(["WORKOUT", "WEEKS", "LIFT", "BODY"]);
/** Con el otro tema, las oscuras salen claras y las claras, oscuras. */
export const lookOf = (kind: HuellaKind, theme: Theme): Look => ((theme === "dark") !== OPPOSITE.has(kind) ? NIGHT : PAPER);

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

type Text = Pick<Huella, "value" | "phrase" | "note" | "facts">;
const DOT = "  ·  ";
type Block = { y: number; size: number; phrase?: number; center?: boolean };
/** La cifra, la frase y los datos que la acompañan, desde la base de la cifra. Devuelve dónde termina. */
function drawText(brush: Brush, { value, phrase, note, facts }: Text, { y, size, phrase: small = 58, center }: Block): number {
  const { ctx, fonts } = brush;
  const place = center ? { x: STORY.width / 2, align: "center" as const } : { x: MARGIN };
  write(brush, value, { size: fit(brush, value, size, WIDTH), y, ...place });
  ctx.font = `500 ${small}px ${fonts.serif}`;
  // Las letras que bajan, como la g de kg, crecen con la cifra.
  let at = y + small * 1.25 + size * 0.16;
  for (const line of wrap(ctx, phrase, center ? WIDTH - 80 : WIDTH)) { write(brush, line, { size: small, y: at, ...place }); at += small * 1.2; }
  const extras = [...(note ? [note] : []), ...facts.map((f) => `${f.value} ${f.label}`)];
  ctx.font = `400 32px ${fonts.sans}`;
  // Lo que no cabe en una línea sobra: la nota va primero porque aclara la cifra.
  while (ctx.measureText(extras.join(DOT)).width > WIDTH) extras.pop();
  if (extras.length > 0) write(brush, extras.join(DOT), { size: 32, y: at + 14, font: "sans", muted: true, ...place });
  return at + 14;
}

/** La línea cruza la imagen de borde a borde y su sombra llega hasta abajo. */
function drawTrend(brush: Brush, huella: Huella, { points, ends }: Extract<Art, { type: "line" }>) {
  const { ctx, look } = brush;
  const top = drawText(brush, huella, { y: 580, size: 250 }) + 170;
  const box = { x: 0, y: top, width: STORY.width - 150, height: 1520 - top };
  ctx.lineWidth = 14; ctx.lineJoin = "round"; ctx.lineCap = "round"; ctx.strokeStyle = look.text; ctx.fillStyle = look.text;
  const end = drawLine(ctx, points, box);
  ctx.lineTo(STORY.width, end.y); ctx.lineTo(STORY.width, STORY.height); ctx.lineTo(0, STORY.height); ctx.closePath();
  faint(brush, FILL_ALPHA, () => ctx.fill());
  ctx.fillStyle = look.bg; dot(ctx, end.x, end.y, 40);
  ctx.fillStyle = look.text; dot(ctx, end.x, end.y, 27);
  if (!ends) return;
  write(brush, ends[0], { size: 44, x: MARGIN, y: 1610, muted: true });
  write(brush, ends[1], { size: 44, x: RIGHT, y: end.y - 64, align: "right" });
}

const TRAIL_BOTTOM = 1640;
/** La primera semana se ve más tenue: el rastro llega hasta hoy. */
const OLDEST_ALPHA = 0.4;
const PAD_POINTS = 36;

/** La pata de Matías llena: la misma forma que en «Mi huella», pero sin puntos. */
function drawSolidPaw({ ctx }: Brush, { x, y, radius, turn }: Step) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(turn); ctx.scale(radius, radius);
  for (const pad of PAW) {
    ctx.save();
    ctx.translate(pad.x, pad.y); ctx.rotate(pad.turn);
    ctx.beginPath();
    for (let i = 0; i < PAD_POINTS; i += 1) {
      const [cos, sin] = [Math.cos((2 * Math.PI * i) / PAD_POINTS), Math.sin((2 * Math.PI * i) / PAD_POINTS)];
      ctx.lineTo(pad.w * (1 + pad.taper * sin) * cos, pad.h * sin);
    }
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

/** La cifra manda y debajo camina Matías: una pisada por semana cumplida. Solo se ve lo logrado. */
function drawTrail(brush: Brush, huella: Huella, { weeks }: Extract<Art, { type: "trail" }>) {
  const top = drawText(brush, huella, { y: 740, size: 520 }) + 70;
  const trail = pawTrail(weeks, WIDTH, TRAIL_BOTTOM - top);
  brush.ctx.fillStyle = brush.look.text;
  trail.forEach((step, i) => faint(brush, OLDEST_ALPHA + ((1 - OLDEST_ALPHA) * (i + 1)) / trail.length, () => drawSolidPaw(brush, { ...step, x: MARGIN + step.x, y: top + step.y })));
}

/** Barras gruesas que nacen en el borde. */
function drawBars(brush: Brush, huella: Huella, { bars }: Extract<Art, { type: "bars" }>) {
  const { ctx, look } = brush;
  const top = drawText(brush, huella, { y: 590, size: 270 }) + 110;
  const row = Math.min(210, (1640 - top) / bars.length);
  const most = Math.max(...bars.map((b) => b.value));
  bars.forEach(({ label, value }, i) => {
    const y = top + i * row;
    write(brush, label, { size: fit(brush, label, 40, WIDTH - 160), x: MARGIN, y: y + 34 });
    write(brush, formatNumber(value), { size: 40, x: RIGHT, y: y + 34, align: "right" });
    ctx.fillStyle = look.text;
    ctx.beginPath(); ctx.roundRect(-40, y + 54, 40 + MARGIN + (WIDTH * value) / most, row * 0.36, 14); ctx.fill();
  });
}

/** La semana entera, un día por línea. */
function drawWeek(brush: Brush, { days }: Extract<Art, { type: "week" }>, top: number) {
  const { ctx, look, fonts } = brush;
  const row = 84;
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

type Circle = { x: number; y: number; radius: number };
function drawDots({ ctx, look }: Brush, { marks, seed }: Extract<Art, { type: "print" }>, shape: Shape, { x, y, radius }: Circle) {
  ctx.fillStyle = look.text;
  for (const p of pawPrint(marks, shape, seed)) dot(ctx, x + p.x * radius, y + p.y * radius, p.r * radius);
}

/** La pata, sola y en el centro, con aire alrededor. */
function drawPaw(brush: Brush, huella: Huella, art: Extract<Art, { type: "print" }>) {
  drawDots(brush, art, "paw", { x: STORY.width / 2, y: 830, radius: 460 });
  drawText(brush, { ...huella, facts: [] }, { y: 1480, size: 180, phrase: 48, center: true });
}

/** El entreno, enorme y saliéndose por la derecha. */
function drawWorkout(brush: Brush, huella: Huella, art: Extract<Art, { type: "print" }>) {
  const top = drawText(brush, huella, { y: 520, size: 170, phrase: 52 });
  const radius = 640;
  drawDots(brush, art, "nose", { x: STORY.width - 110, y: top + 60 + radius, radius });
}

const [PLATE_HEIGHT, PLATE_WIDTH] = [700, 106];
/** La barra sin discos, de cerca. */
const BARE_ZOOM = 2.6;

/** La barra cruza la imagen de lado a lado, y se ve más de cerca con discos chicos: siempre llena su espacio y nunca hace ver poco un peso. */
function drawBar(brush: Brush, huella: Huella, { plates, unit }: Extract<Art, { type: "bar" }>) {
  const { ctx, look } = brush;
  const [cx, cy] = [STORY.width / 2, 1270];
  drawText(brush, huella, { y: 570, size: 250 });
  const scales = plates.map((p) => plateScale(p, unit));
  const largest = Math.max(...scales, 0);
  // Con más peso igual se nota: los discos grandes ocupan más, y además suelen ser más.
  const zoom = largest > 0 ? (0.6 + 0.4 * largest) / largest : BARE_ZOOM;
  const [collar, gap] = [130, 6];
  // Con muchos discos se angostan antes que salirse de la imagen.
  const room = STORY.width / 2 - collar - 80 - gap * scales.length;
  const thin = Math.min(1, room / scales.reduce((total, scale) => total + scale * zoom * PLATE_WIDTH, 0));
  const block = (x: number, width: number, height: number, radius: number) => { ctx.beginPath(); ctx.roundRect(x, cy - height / 2, width, height, radius); ctx.fill(); };
  // La barra va detrás: más apagada, y sin asomarse entre un disco y otro. Sin discos, es ella la que se muestra.
  const bar = largest > 0 ? look.muted : look.text;
  ctx.fillStyle = bar;
  block(0, STORY.width, 16 * zoom, 0);
  for (const side of [-1, 1]) {
    const place = (from: number, width: number, height: number, radius: number) => block(side === 1 ? cx + from : cx - from - width, width, height, radius);
    // El cilindro donde van los discos es más grueso que la barra y sale por el borde.
    place(collar, STORY.width / 2 - collar, 34 * zoom, 0);
    place(collar - 24 * zoom, 24 * zoom, 84 * zoom, 8);
    let x = collar + gap;
    for (const scale of scales) {
      const [width, height] = [scale * zoom * PLATE_WIDTH * thin, scale * zoom * PLATE_HEIGHT];
      ctx.fillStyle = look.bg; place(x - gap, width + 2 * gap, 60 * zoom, 0);
      ctx.fillStyle = look.text; place(x, width, height, 14);
      x += width + gap;
    }
    ctx.fillStyle = bar;
  }
}

function drawRoutine(brush: Brush, huella: Huella, art: Extract<Art, { type: "week" }>, matias: HTMLImageElement) {
  // Matías y una frase que no explica quién es: esa pregunta es la que abre la conversación.
  const { ctx, fonts } = brush;
  const face = 380;
  ctx.drawImage(matias, (STORY.width - face * MATIAS_RATIO) / 2, 370, face * MATIAS_RATIO, face);
  ctx.font = `500 108px ${fonts.serif}`;
  wrap(ctx, huella.value, 640).forEach((line, i) => write(brush, line, { size: 108, x: STORY.width / 2, y: 870 + i * 108, align: "center" }));
  drawWeek(brush, art, 1100);
}

function drawArt(brush: Brush, huella: Huella, matias: HTMLImageElement) {
  const { art, kind } = huella;
  switch (art.type) {
    case "week": return drawRoutine(brush, huella, art, matias);
    case "print": return kind === "WORKOUT" ? drawWorkout(brush, huella, art) : drawPaw(brush, huella, art);
    case "bar": return drawBar(brush, huella, art);
    case "trail": return drawTrail(brush, huella, art);
    case "line": return drawTrend(brush, huella, art);
    case "bars": return drawBars(brush, huella, art);
  }
}

/** Lo común a todas es poco: el nombre y la fecha arriba, y la firma abajo. Lo demás cambia en cada una. */
function draw(huella: Huella, theme: Theme, fonts: Fonts, matias: HTMLImageElement): HTMLCanvasElement {
  const look = lookOf(huella.kind, theme);
  const ctx = canvasOf(STORY.width, STORY.height);
  const brush: Brush = { ctx, look, fonts };
  ctx.fillStyle = look.bg;
  ctx.fillRect(0, 0, STORY.width, STORY.height);
  drawArt(brush, huella, matias);

  // La de la rutina lleva el nombre que le puso la persona.
  const heading = huella.kind === "ROUTINE" ? huella.phrase : es.share.huellas.names[huella.kind];
  write(brush, heading, { size: fit(brush, heading, 44, WIDTH - 400), x: MARGIN, y: HEAD });
  write(brush, huella.period, { size: 30, x: RIGHT, y: HEAD, font: "sans", muted: true, align: "right" });
  drawBraid(brush, huella.crossings, HEAD + 44);

  const face = 72;
  ctx.drawImage(matias, MARGIN, SIGN - face + 18, face * MATIAS_RATIO, face);
  write(brush, es.app.name, { size: 38, x: MARGIN + face + 16, y: SIGN - 4 });
  return ctx.canvas;
}

export async function drawHuellas(huellas: Huella[]): Promise<File[]> {
  const [fonts, matias] = await Promise.all([brandFonts(), matiasImage()]);
  const theme = readTheme();
  const files: File[] = [];
  // De una en una: seis lienzos de este tamaño a la vez no caben en un teléfono modesto.
  for (const h of huellas) files.push(new File([await toBlob(draw(h, theme, fonts, matias), "image/png")], `matias-huella-${h.kind.toLowerCase()}.png`, { type: "image/png" }));
  return files;
}
