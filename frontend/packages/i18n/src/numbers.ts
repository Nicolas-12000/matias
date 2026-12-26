// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

const decimal = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 2, useGrouping: false });

/** 82.5 → "82,5" (DESIGN.md §3). */
export const formatNumber = (value: number): string => decimal.format(value);

/** Lo que la persona escribe, con coma o punto. `null` si no es un número. */
export function parseNumber(text: string): number | null {
  const clean = text.trim().replace(",", ".");
  return /^\d+(\.\d+)?$/.test(clean) ? Number(clean) : null;
}
