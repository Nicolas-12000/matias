// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { colors, typography } from "@matias/design-tokens";
import { es, interpolate } from "@matias/i18n";
import { SITE_URL } from "../site";
import { brandFonts, canvasOf, drawLine, MATIAS_RATIO, matiasImage, toBlob, wrap, type Fonts } from "./canvas";
import { A4, buildPdf, type PdfPage } from "./pdf";

const t = es.share.pdf;
const c = colors.light;
/** 200 puntos por pulgada: nítido impreso y liviano para mandarlo por mensaje. */
const SCALE = 2.75;
const MARGIN = 48;
const WIDTH = A4.width - 2 * MARGIN;
const BOTTOM = A4.height - 64;
const WATERMARK = 340;
const WATERMARK_ALPHA = 0.05;

const STYLES = {
  title: { size: typography["title-1"].size, line: 34, weight: 500, family: "serif" },
  heading: { size: 17, line: 24, weight: 500, family: "serif" },
  day: { size: 13, line: 20, weight: 500, family: "serif" },
  metric: { size: typography["title-2"].size, line: 28, weight: 500, family: "serif" },
  body: { size: 10.5, line: 15, weight: 400, family: "sans" },
  strong: { size: 10.5, line: 15, weight: 500, family: "sans" },
  small: { size: 9, line: 13, weight: 400, family: "sans" },
} as const;
export type Style = keyof typeof STYLES;
export type Cell = { text: string; style?: Style; muted?: boolean; note?: string };
type Page = { ctx: CanvasRenderingContext2D; texts: PdfPage["texts"] };
export type Made = { file: File; preview: Blob };

/** Hojas A4 que se escriben de arriba abajo y pasan solas a la siguiente. */
export class Sheets {
  private readonly pages: Page[] = [];
  private y = 0;

  private constructor(private readonly fonts: Fonts, private readonly matias: HTMLImageElement) { this.turn(); }

  static async open(): Promise<Sheets> {
    return new Sheets(...(await Promise.all([brandFonts(), matiasImage()])));
  }

  private get page(): Page { return this.pages.at(-1)!; }

  private turn() {
    const ctx = canvasOf(Math.round(A4.width * SCALE), Math.round(A4.height * SCALE));
    ctx.scale(SCALE, SCALE);
    // Sin esto Chrome redondea el avance de cada letra al tamaño sin escalar y el texto sale mal espaciado.
    ctx.textRendering = "geometricPrecision";
    ctx.fillStyle = c.surface;
    // Un punto de más: el lienzo redondea hacia arriba y la última fila quedaría negra.
    ctx.fillRect(0, 0, A4.width + 1, A4.height + 1);
    ctx.globalAlpha = WATERMARK_ALPHA;
    ctx.drawImage(this.matias, (A4.width - WATERMARK * MATIAS_RATIO) / 2, (A4.height - WATERMARK) / 2, WATERMARK * MATIAS_RATIO, WATERMARK);
    ctx.globalAlpha = 1;
    this.pages.push({ ctx, texts: [] });
    this.y = MARGIN;
  }

  /** Asegura el espacio: un título nunca queda solo al final de una hoja. */
  need(height: number) { if (this.y + height > BOTTOM) this.turn(); }
  space(height: number) { this.y += height; }

  private use(style: Style, muted = false) {
    const s = STYLES[style];
    this.page.ctx.font = `${s.weight} ${s.size}px ${this.fonts[s.family]}`;
    this.page.ctx.fillStyle = muted ? c["text-muted"] : c.text;
    return s;
  }

  private write(text: string, x: number, y: number, style: Style, muted = false) {
    const { size } = this.use(style, muted);
    this.page.ctx.fillText(text, x, y + size);
    // El espacio que no se parte es solo para dibujar: quien busca en el PDF escribe uno normal.
    this.page.texts.push({ text: text.replaceAll("\u00a0", " "), x, y: y + size, size });
  }

  private rule(y: number) {
    this.page.ctx.fillStyle = c.border;
    this.page.ctx.fillRect(MARGIN, y, WIDTH, 0.75);
  }

  text(text: string, style: Style = "body", muted = false) {
    const { line } = this.use(style, muted);
    for (const row of wrap(this.page.ctx, text, WIDTH)) { this.need(line); this.write(row, MARGIN, this.y, style, muted); this.y += line; }
  }

  /** Encabezado del documento, con el monograma a la derecha. */
  cover(title: string, lines: string[]) {
    const face = 56;
    this.page.ctx.drawImage(this.matias, A4.width - MARGIN - face * MATIAS_RATIO, MARGIN, face * MATIAS_RATIO, face);
    const { line } = this.use("title");
    for (const row of wrap(this.page.ctx, title, WIDTH - face - 24)) { this.write(row, MARGIN, this.y, "title"); this.y += line; }
    this.space(4);
    for (const text of lines) this.text(text, "body", true);
    this.y = Math.max(this.y, MARGIN + face) + 16;
  }

  heading(text: string, keep = 60, style: Style = "heading") {
    this.need(STYLES[style].line + keep);
    this.text(text, style);
    this.space(4);
  }

  tiles(tiles: Array<{ label: string; value: string }>) {
    const width = WIDTH / tiles.length;
    this.need(56);
    this.rule(this.y);
    tiles.forEach(({ label, value }, i) => { this.write(value, MARGIN + i * width, this.y + 10, "metric"); this.write(label, MARGIN + i * width, this.y + 38, "small", true); });
    this.y += 64;
  }

  /** `widths` son fracciones del ancho. El texto que no cabe baja de línea y la fila crece. */
  table(columns: string[], rows: Cell[][], widths: number[]) {
    const left = widths.map((_, i) => MARGIN + widths.slice(0, i).reduce((sum, w) => sum + w, 0) * WIDTH);
    const head = () => { columns.forEach((text, i) => this.write(text, left[i]!, this.y, "small", true)); this.y += 16; };
    this.need(48);
    head();
    for (const row of rows) {
      const cells = row.map((cell, i) => {
        const width = widths[i]! * WIDTH - 10;
        const lines = (text: string, style: Style) => { this.use(style); return wrap(this.page.ctx, text, width); };
        const style = cell.style ?? "body";
        return { cell, style, main: lines(cell.text, style), note: cell.note ? lines(cell.note, "small") : [] };
      });
      const height = Math.max(...cells.map(({ main, note }) => main.length * STYLES.body.line + note.length * STYLES.small.line));
      if (this.y + height + 12 > BOTTOM) { this.turn(); head(); }
      this.rule(this.y);
      cells.forEach(({ cell, style, main, note }, i) => {
        let y = this.y + 6;
        for (const line of main) { this.write(line, left[i]!, y, style, cell.muted); y += STYLES.body.line; }
        for (const line of note) { this.write(line, left[i]!, y, "small", true); y += STYLES.small.line; }
      });
      this.y += height + 12;
    }
    this.space(12);
  }

  chart(points: Array<{ date: string; value: number }>) {
    const height = 110;
    this.need(height + 24);
    const { ctx } = this.page;
    ctx.strokeStyle = c.data; ctx.lineWidth = 1.75; ctx.lineJoin = "round";
    drawLine(ctx, points, { x: MARGIN, y: this.y + 8, width: WIDTH, height: height - 16 });
    this.rule(this.y + height);
    this.y += height + 12;
  }

  async finish(title: string, name: string): Promise<Made> {
    const site = `${interpolate(t.made, { name: es.app.name })} · ${SITE_URL.replace(/^https?:\/\//, "")}`;
    const written = this.pages.splice(0);
    const pages = await Promise.all(written.map(async (page, i) => {
      this.pages.push(page);
      this.rule(A4.height - 48);
      this.write(site, MARGIN, A4.height - 40, "small", true);
      const number = interpolate(t.page, { n: i + 1, total: written.length });
      this.write(number, A4.width - MARGIN - page.ctx.measureText(number).width, A4.height - 40, "small", true);
      const { canvas } = page.ctx;
      const image = await toBlob(canvas, "image/jpeg");
      return { image, page: { jpeg: new Uint8Array(await image.arrayBuffer()), pixels: { width: canvas.width, height: canvas.height }, texts: page.texts } };
    }));
    return { file: new File([buildPdf(pages.map((p) => p.page), title)], name, { type: "application/pdf" }), preview: pages[0]!.image };
  }
}

/** Nombre de archivo sin tildes ni signos, que no falla en ningún sistema. */
export const fileName = (...parts: string[]): string =>
  `${["matias", ...parts].join("-").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80)}.pdf`;
