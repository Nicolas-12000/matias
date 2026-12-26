// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { brand, colors, dataPalettes, layout, minTouchTarget, motion, radius, spacing, typography } from "./tokens";

const vars = (palette: Record<string, string>): string => Object.entries(palette).map(([k, v]) => `  --${k}: ${v};`).join("\n");

// El modo sigue al sistema; el selector manual de Perfil fija `data-theme` en <html>.
export function buildCss(): string {
  const motionVars = Object.entries(motion).map(([k, m]) => `  --motion-${k}: ${m.ms}ms ${m.curve};`).join("\n");
  return [
    `:root {\n${vars({ ...colors.light, ...brand.light })}\n${motionVars}\n}`,
    `@media (prefers-color-scheme: dark) {\n  :root:not([data-theme="light"]) {\n${vars({ ...colors.dark, ...brand.dark }).replace(/^/gm, "  ")}\n  }\n}`,
    `:root[data-theme="dark"] {\n${vars({ ...colors.dark, ...brand.dark })}\n}`,
    `@media (prefers-reduced-motion: reduce) {\n  :root {\n    --motion-fast: 120ms linear;\n    --motion-base: 120ms linear;\n    --motion-slow: 120ms linear;\n    --motion-celebrate: 120ms linear;\n    --motion-exit: 120ms linear;\n  }\n}`,
  ].join("\n\n") + "\n";
}

// Paletas de datos y medidas que las clases de Tailwind no cubren.
const measures = (): string =>
  [
    ...dataPalettes.categorical.map((c, i) => `  --data-${i + 1}: ${c};`),
    `  --touch: ${minTouchTarget}px;`,
    `  --scrim: ${colors.dark.bg};`,
  ].join("\n");

const minWidth = (px: number, margin: number, gap: number): string =>
  `@media (min-width: ${px}px) {\n  :root {\n    --margin: ${margin}px;\n    --gap: ${gap}px;\n  }\n}`;

/**
 * Tema de Tailwind generado de los tokens. Se borran sus colores, tamaños y radios de fábrica, así una
 * clase con un valor que no está en DESIGN.md simplemente no existe.
 */
export function buildTailwindTheme(): string {
  const { compact, ...wider } = layout;
  const rem = (px: number) => `${px / 16}rem`;
  return [
    `:root {\n${measures()}\n  --margin: ${compact.margin}px;\n  --gap: ${compact.gap}px;\n}`,
    ...Object.values(wider).map((l) => minWidth(l.minWidth, l.margin, l.gap)),
    [
      "@theme inline {",
      "  --color-*: initial;",
      "  --text-*: initial;",
      "  --radius-*: initial;",
      "  --breakpoint-*: initial;",
      "  --spacing: initial;",
      "  --spacing-*: initial;",
      ...Object.keys(colors.light).map((name) => `  --color-${name}: var(--${name});`),
      ...dataPalettes.categorical.map((_, i) => `  --color-data-${i + 1}: var(--data-${i + 1});`),
      "  --spacing-0: 0px;",
      ...spacing.map((px) => `  --spacing-${px}: ${px}px;`),
      "  --spacing-margin: var(--margin);",
      "  --spacing-gap: var(--gap);",
      "  --spacing-touch: var(--touch);",
      ...Object.entries(radius).map(([name, px]) => `  --radius-${name}: ${px}px;`),
      ...Object.entries(typography).flatMap(([name, t]) => [
        `  --text-${name}: ${rem(t.size)};`, `  --text-${name}--line-height: ${rem(t.line)};`, `  --text-${name}--font-weight: ${t.weight};`,
      ]),
      ...Object.entries(wider).map(([name, l]) => `  --breakpoint-${name}: ${l.minWidth}px;`),
      "}",
    ].join("\n"),
  ].join("\n\n") + "\n";
}

export const buildStylesheet = (): string => `/* Generado por \`pnpm tokens\` desde packages/design-tokens. No editar a mano. */\n${buildCss()}\n${buildTailwindTheme()}`;
