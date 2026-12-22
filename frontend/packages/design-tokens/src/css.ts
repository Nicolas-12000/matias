// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { colors, motion } from "./tokens";

const vars = (palette: Record<string, string>): string => Object.entries(palette).map(([k, v]) => `  --${k}: ${v};`).join("\n");

// El modo sigue al sistema; el selector manual de Perfil fija `data-theme` en <html>.
export function buildCss(): string {
  const motionVars = Object.entries(motion).map(([k, m]) => `  --motion-${k}: ${m.ms}ms ${m.curve};`).join("\n");
  return [
    `:root {\n${vars(colors.light)}\n${motionVars}\n}`,
    `@media (prefers-color-scheme: dark) {\n  :root:not([data-theme="light"]) {\n${vars(colors.dark).replace(/^/gm, "  ")}\n  }\n}`,
    `:root[data-theme="dark"] {\n${vars(colors.dark)}\n}`,
    `@media (prefers-reduced-motion: reduce) {\n  :root {\n    --motion-fast: 120ms linear;\n    --motion-base: 120ms linear;\n    --motion-slow: 120ms linear;\n    --motion-exit: 120ms linear;\n  }\n}`,
  ].join("\n\n") + "\n";
}
