// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

/** Fuentes de la marca para un lienzo: Next les cambia el nombre, así que se leen de la página. */
export type Fonts = { serif: string; sans: string };

export async function brandFonts(): Promise<Fonts> {
  const style = getComputedStyle(document.documentElement);
  // Next le suma un respaldo `local()` que no está en Android ni en Linux, y pedirlo rechaza la carga entera.
  const own = (variable: string) => style.getPropertyValue(variable).split(",")[0]!.trim();
  const fonts = { serif: `${own("--font-newsreader")}, serif`, sans: `${own("--font-inter")}, sans-serif` };
  // Un lienzo no espera a las fuentes: sin esto la primera imagen sale con la del sistema.
  await Promise.all([`500 40px ${fonts.serif}`, `400 40px ${fonts.sans}`, `500 40px ${fonts.sans}`].map((font) => document.fonts.load(font, "Aáñ0")));
  return fonts;
}

const PORTRAIT = ["bust", "head", "eyes", "ear-left", "ear-right", "collar"];
/** El monograma recortado, como en `Matias`: 156 de ancho por 164 de alto. */
export const MATIAS_RATIO = 156 / 164;

export async function matiasImage(): Promise<HTMLImageElement> {
  const art = await (await fetch("/brand/matias.svg")).text();
  const symbols = [...art.matchAll(/<symbol[\s\S]*?<\/symbol>/g)].join("");
  const url = URL.createObjectURL(new Blob([`<svg xmlns="http://www.w3.org/2000/svg" width="624" height="656" viewBox="22 35 156 164">${symbols}${PORTRAIT.map((id) => `<use href="#${id}" width="200" height="200"/>`).join("")}</svg>`], { type: "image/svg+xml" }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function canvasOf(width: number, height: number): CanvasRenderingContext2D {
  const canvas = Object.assign(document.createElement("canvas"), { width, height });
  return canvas.getContext("2d")!;
}

export const toBlob = (canvas: HTMLCanvasElement, type: string): Promise<Blob> =>
  new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("The canvas gave no image"))), type, 0.9));

/** Parte un texto en líneas que caben. Una palabra más ancha que todo se queda sola, y un número va con lo que cuenta. */
export function wrap(ctx: CanvasRenderingContext2D, text: string, width: number): string[] {
  const lines: string[] = [];
  for (const word of text.replace(/(\d) /g, "$1\u00a0").split(" ")) {
    const joined = lines.length > 0 ? `${lines.at(-1)} ${word}` : word;
    if (lines.length > 0 && ctx.measureText(joined).width <= width) lines[lines.length - 1] = joined;
    else lines.push(word);
  }
  return lines;
}

/** Una línea en el tiempo que llena su caja. */
export function drawLine(ctx: CanvasRenderingContext2D, points: Array<{ date: string; value: number }>, box: { x: number; y: number; width: number; height: number }): { x: number; y: number } {
  const days = points.map((p) => Date.parse(p.date));
  const values = points.map((p) => p.value);
  const [from, to, low, high] = [days[0]!, days.at(-1)!, Math.min(...values), Math.max(...values)];
  const at = (i: number) => ({ x: box.x + ((days[i]! - from) / (to - from || 1)) * box.width, y: box.y + box.height - ((values[i]! - low) / (high - low || 1)) * box.height });
  ctx.beginPath();
  points.forEach((_, i) => { const { x, y } = at(i); if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); });
  ctx.stroke();
  return at(points.length - 1);
}
