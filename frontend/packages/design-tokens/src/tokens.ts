// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

// Fuente única de los tokens de DESIGN.md §2 a §5. Nada de valores sueltos en el resto del código.

export const colors = {
  light: {
    bg: "#F7F4EF", surface: "#FFFDFA", "surface-2": "#EFEBE4", border: "#E2DDD4",
    text: "#1C1B19", "text-muted": "#6B665E", accent: "#1C1B19", "accent-contrast": "#FFFDFA",
    success: "#4F7A5C", warning: "#955E1A", danger: "#A63D2F", "focus-ring": "#1C1B19", data: "#2F5F78",
  },
  dark: {
    bg: "#131211", surface: "#1B1A18", "surface-2": "#242320", border: "#2F2D2A",
    text: "#EEEAE3", "text-muted": "#A39D93", accent: "#EDE7DC", "accent-contrast": "#1C1B19",
    success: "#8DB89A", warning: "#E0A55C", danger: "#E08A7C", "focus-ring": "#EDE7DC", data: "#8FB5C4",
  },
} as const;
export type ColorToken = keyof (typeof colors)["light"];

// Capas de Matías (§1.3): siempre un perro blanco con ojos y nariz oscuros; en oscuro solo se suaviza el blanco.
export const brand = {
  light: { fur: "#FFFDFA", ink: "#1C1B19", seal: "#1C1B19" },
  dark: { fur: "#EDE7DC", ink: "#1C1B19", seal: "#E8E3DA" },
} as const;

// Paletas de datos (§2.3): separadas de la marca para que un gráfico no se confunda con un botón.
export const dataPalettes = {
  categorical: ["#4C6A92", "#C07A3E", "#5E8F6E", "#8A5A8C", "#B8A040", "#3F8A8C", "#A9574F", "#6F6A64"],
  diverging: { negative: "#A9574F", positive: "#4C6A92" },
} as const;

export const spacing = [4, 8, 12, 16, 24, 32, 48, 64] as const;
export const radius = { field: 6, card: 12, sheet: 20 } as const;
export const minTouchTarget = 48;

export const typography = {
  hero: { size: 64, line: 66, family: "serif", weight: 500 },
  display: { size: 40, line: 44, family: "serif", weight: 500 },
  "title-1": { size: 28, line: 34, family: "serif", weight: 500 },
  "title-2": { size: 22, line: 28, family: "serif", weight: 500 },
  body: { size: 16, line: 24, family: "sans", weight: 400 },
  label: { size: 14, line: 20, family: "sans", weight: 500 },
  caption: { size: 12, line: 16, family: "sans", weight: 400 },
  metric: { size: 32, line: 36, family: "sans", weight: 600 },
} as const;

const standard = "cubic-bezier(0.2, 0, 0, 1)";
export const motion = {
  fast: { ms: 120, curve: standard },
  base: { ms: 200, curve: standard },
  slow: { ms: 320, curve: standard },
  celebrate: { ms: 600, curve: standard },
  exit: { ms: 160, curve: "cubic-bezier(0.4, 0, 1, 1)" },
} as const;

// Clases de ancho de ventana (§4.3).
export const layout = {
  compact: { minWidth: 0, margin: 16, gap: 12 },
  medium: { minWidth: 600, margin: 24, gap: 16 },
  expanded: { minWidth: 840, margin: 24, gap: 24 },
  large: { minWidth: 1200, margin: 32, gap: 24 },
  extraLarge: { minWidth: 1600, margin: 40, gap: 24 },
} as const;
