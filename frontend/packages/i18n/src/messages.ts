// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import type { AlertCode } from "@matias/engine";
import { es } from "./es";

export type MotivationCode = keyof typeof es.motivation;
type Params = Record<string, number | string>;

export function interpolate(template: string, params: Params): string {
  return template.replace(/\{(\w+)\}/g, (whole, key: string) => {
    const value = params[key];
    return value === undefined ? whole : String(value);
  });
}

// El módulo hace que cualquier semilla sea válida, también las negativas.
function pick(variants: readonly string[], seed: number): string {
  const index = ((seed % variants.length) + variants.length) % variants.length;
  return variants[index] as string;
}

/** Los del rango dependen de la serie que sigue y se arman con ella, en `es.today.range`. */
export type FixedAlertCode = Exclude<AlertCode, "BELOW_RANGE" | "ABOVE_RANGE">;

export function alertMessage(code: FixedAlertCode, params: Params, seed: number): string {
  return interpolate(pick(es.alerts[code], seed), params);
}

export function motivationMessage(code: MotivationCode, params: Params, seed: number): string {
  return interpolate(pick(es.motivation[code], seed), params);
}
