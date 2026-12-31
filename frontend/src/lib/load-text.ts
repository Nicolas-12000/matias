// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

// Aparte de workout-text.ts: aquí vive cómo se nombra lo que se anota, sea peso, lastre o ayuda (REQ-BODYLOAD).
import { KG_PER_LB, type LoadKind, type WeightUnit } from "@matias/engine";
import { es, formatNumber, interpolate } from "@matias/i18n";

const t = es.today.load;
/** Un lastre así de cerca del peso corporal casi siempre es el peso corporal. */
const TOO_MUCH = 0.7;

const isAdded = (kind: LoadKind) => kind === "BODY_PLUS_ADDED" || kind === "ADDED_ONLY";
export const fromKg = (kg: number, unit: WeightUnit): number => (unit === "KG" ? kg : kg / KG_PER_LB);

/** Nombre del campo: Peso, Lastre o Ayuda. */
export const loadLabel = (kind: LoadKind): string => (kind === "ASSISTANCE" ? t.assistance : isAdded(kind) ? t.added : es.today.sheet.weight);

/** Encabezado de la columna. Lo normal sigue siendo solo la unidad. */
export const loadColumn = (kind: LoadKind, unit: WeightUnit): string =>
  kind === "NORMAL" ? es.app.units[unit] : interpolate(t.column, { label: loadLabel(kind), unit: es.app.units[unit] });

/** El número de una celda, bajo un encabezado que ya dice la unidad. */
export const loadValue = (kind: LoadKind, weight: number): string =>
  !isAdded(kind) ? formatNumber(weight) : weight === 0 ? t.none : interpolate(t.plus, { weight: formatNumber(weight) });

/** El número con su unidad, para leerse solo: «60 kg», «Sin lastre», «+10 kg», «20 kg de ayuda». */
export const loadText = (kind: LoadKind, weight: number, unit: WeightUnit): string =>
  isAdded(kind) && weight === 0 ? t.none : interpolate(kind === "ASSISTANCE" ? t.ofHelp : t.withUnit, { weight: loadValue(kind, weight), unit: es.app.units[unit] });

/** Avisa, sin bloquear, si parece que se escribió el peso corporal. */
export const looksLikeBodyWeight = (kind: LoadKind, weight: number | null, unit: WeightUnit, bodyWeightKg: number | null): boolean =>
  isAdded(kind) && weight !== null && bodyWeightKg !== null && weight >= TOO_MUCH * fromKg(bodyWeightKg, unit);
