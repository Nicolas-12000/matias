// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { expect, it } from "vitest";
import { buildPdf } from "./pdf";

const page = (text: string) => ({ jpeg: new Uint8Array([255, 216, 255, 217]), pixels: { width: 2, height: 2 }, texts: [{ text, x: 40, y: 60, size: 10 }] });

it("points every object of the PDF at its real place, also with accents before it", async () => {
  const bytes = new Uint8Array(await buildPdf([page("Extensión"), page("Dos")], "Rutina de tríceps").arrayBuffer());
  const file = new TextDecoder("latin1").decode(bytes);
  expect(file.startsWith("%PDF-1.4")).toBe(true);
  const table = Number(/startxref\n(\d+)/.exec(file)![1]);
  expect(file.slice(table, table + 4)).toBe("xref");
  const offsets = [...file.slice(table).matchAll(/(\d{10}) 00000 n/g)].map((m) => Number(m[1]));
  expect(offsets).toHaveLength(4 + 2 * 3);
  offsets.forEach((offset, i) => expect(file.slice(offset)).toMatch(new RegExp(`^${i + 1} 0 obj`)));
});

it("keeps Spanish letters in the text layer and never breaks the file with odd ones", async () => {
  const file = await buildPdf([page("ñ–😀)")], "T").text();
  expect(file).toContain("<f1963f29> Tj");
});
