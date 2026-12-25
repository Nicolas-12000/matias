// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

/** Una página ya dibujada. Las medidas van en puntos, con el origen arriba a la izquierda. */
export type PdfPage = { jpeg: Uint8Array; pixels: { width: number; height: number }; texts: Array<{ text: string; x: number; y: number; size: number }> };
export const A4 = { width: 595, height: 842 } as const;

// Lo que WinAnsi guarda en otro lugar que Unicode; el resto del español coincide.
const WIN_ANSI: Record<string, number> = { "–": 0x96, "—": 0x97, "…": 0x85, "‘": 0x91, "’": 0x92, "“": 0x93, "”": 0x94, "•": 0x95, "€": 0x80, "−": 0x2d };
const hex = (codes: number[]) => `<${codes.map((c) => c.toString(16).padStart(2, "0")).join("")}>`;
const winAnsi = (text: string) => hex([...text].map((ch) => WIN_ANSI[ch] ?? (ch.codePointAt(0)! < 256 ? ch.codePointAt(0)! : 0x3f)));
const utf16 = (text: string) => hex([0xfe, 0xff, ...[...Array(text.length).keys()].flatMap((i) => [text.charCodeAt(i) >> 8, text.charCodeAt(i) & 255])]);

/**
 * PDF de páginas dibujadas en un lienzo, con el mismo texto encima en modo invisible: se ve con las fuentes de la marca y
 * aun así se puede buscar, copiar y leer en voz alta (REQ-SHARE-7). Es lo que hace un escáner con reconocimiento de texto.
 */
export function buildPdf(pages: PdfPage[], title: string): Blob {
  const encoder = new TextEncoder();
  const parts: Uint8Array[] = [];
  const offsets: number[] = [];
  let length = 0;
  const add = (part: string | Uint8Array) => { const bytes = typeof part === "string" ? encoder.encode(part) : part; parts.push(bytes); length += bytes.length; };
  const object = (body: string, stream?: Uint8Array) => {
    offsets.push(length);
    add(`${offsets.length} 0 obj\n${body}\n`);
    if (stream) { add("stream\n"); add(stream); add("\nendstream\n"); }
    add("endobj\n");
  };
  const first = 5;
  add("%PDF-1.4\n%\u00e2\u00e3\n");
  object("<< /Type /Catalog /Pages 2 0 R /Lang (es) /ViewerPreferences << /DisplayDocTitle true >> >>");
  object(`<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${first + i * 3} 0 R`).join(" ")}] >>`);
  object("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  object(`<< /Title ${utf16(title)} >>`);
  pages.forEach(({ jpeg, pixels, texts }, i) => {
    const at = first + i * 3;
    const layer = texts.map((t) => `/F ${t.size} Tf 1 0 0 1 ${t.x.toFixed(1)} ${(A4.height - t.y).toFixed(1)} Tm ${winAnsi(t.text)} Tj`).join("\n");
    const content = encoder.encode(`q ${A4.width} 0 0 ${A4.height} 0 0 cm /I Do Q\nBT 3 Tr\n${layer}\nET`);
    object(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A4.width} ${A4.height}] /Resources << /Font << /F 3 0 R >> /XObject << /I ${at + 2} 0 R >> >> /Contents ${at + 1} 0 R >>`);
    object(`<< /Length ${content.length} >>`, content);
    object(`<< /Type /XObject /Subtype /Image /Width ${pixels.width} /Height ${pixels.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>`, jpeg);
  });
  const table = length;
  add(`xref\n0 ${offsets.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}`);
  add(`trailer\n<< /Size ${offsets.length + 1} /Root 1 0 R /Info 4 0 R >>\nstartxref\n${table}\n%%EOF\n`);
  return new Blob(parts as BlobPart[], { type: "application/pdf" });
}
