// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import type { RoutineExerciseConfig, WeightUnit } from "@matias/engine";
import { es, formatNumber, interpolate } from "@matias/i18n";
import type { WorkoutExercise } from "@matias/local-db";

export const localDate = (at = new Date()): string =>
  `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, "0")}-${String(at.getDate()).padStart(2, "0")}`;

/** Lunes = 1 … domingo = 7. */
export const dayOfWeek = (at = new Date()): number => at.getDay() || 7;

/** Lunes de la semana de una fecha local. */
export function weekStart(date: string): string {
  const at = new Date(`${date}T12:00:00`);
  at.setDate(at.getDate() - (dayOfWeek(at) - 1));
  return localDate(at);
}

/** Suma días a una fecha local. Al mediodía, para que un cambio de hora no corra el día. */
export function shiftDate(date: string, days: number): string {
  const at = new Date(`${date}T12:00:00`);
  at.setDate(at.getDate() + days);
  return localDate(at);
}

const shortDate = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "short" });
const longDate = new Intl.DateTimeFormat("es-CO", { weekday: "long", day: "numeric", month: "long" });
const fullDate = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "long", year: "numeric" });
export const formatDate = (date: string, style: "short" | "long" | "full" = "short"): string =>
  ({ short: shortDate, long: longDate, full: fullDate })[style].format(new Date(`${date}T12:00:00`));
const monthYear = new Intl.DateTimeFormat("es-CO", { month: "long", year: "numeric" });
/** `YYYY-MM` en palabras. */
export const formatMonth = (month: string): string => monthYear.format(new Date(`${month}-15T12:00:00`));

export const planText = (config: Pick<RoutineExerciseConfig, "sets" | "repRange" | "measure">): string =>
  interpolate(config.measure === "SECONDS" ? es.today.planSeconds : es.today.plan, { sets: config.sets, range: [...new Set([config.repRange.min, config.repRange.max])].join("–") });

const twoDigits = (n: number) => String(n).padStart(2, "0");
/** Cuánto descansar, en palabras cortas: «45 s», «2 min», «1:30 min». */
export function restText(seconds: number): string {
  const t = es.today.rest;
  const [m, s] = [Math.floor(seconds / 60), seconds % 60];
  return interpolate(m === 0 ? t.seconds : s === 0 ? t.minutes : t.both, { m, s: m === 0 ? s : twoDigits(s) });
}
export const clockText = (seconds: number): string => interpolate(es.today.rest.clock, { m: Math.floor(seconds / 60), s: twoDigits(seconds % 60) });

type DoneSet = { setNumber: number; side: "LEFT" | "RIGHT" | null; weight: number; unit: WeightUnit; reps: number | null; durationSeconds: number | null };

/** Series hechas en una línea: «60 kg × 12, 10 · 55 kg × 12». En unilaterales, izquierda/derecha. */
export function setsText(sets: DoneSet[], measure: "REPS" | "SECONDS"): string {
  const groups: Array<{ load: string; amounts: string[]; last: number }> = [];
  for (const s of [...sets].sort((a, b) => a.setNumber - b.setNumber || (a.side === "LEFT" ? -1 : 1))) {
    const amount = String(s.reps ?? s.durationSeconds ?? 0);
    const load = s.weight > 0 ? `${formatNumber(s.weight)} ${es.app.units[s.unit]}` : "";
    const group = groups.at(-1);
    if (group?.load !== load) groups.push({ load, amounts: [amount], last: s.setNumber });
    else if (s.side && group.last === s.setNumber) group.amounts.push(`${group.amounts.pop()}/${amount}`);
    else { group.amounts.push(amount); group.last = s.setNumber; }
  }
  return groups.map(({ load, amounts }) => (load ? `${load} × ${amounts.join(", ")}` : `${amounts.join(", ")} ${es.app.amount[measure]}`)).join(" · ");
}

type ChipReason = keyof typeof es.today.chips;
export type Reason = { code: ChipReason; chip: string; why: string };

/** Chip del encabezado (DESIGN.md §6.1). Mantener es lo normal: sin chip (P40). */
export function reasonOf(exercise: WorkoutExercise): Reason | null {
  const { reason, rows, target, config } = exercise;
  if (!(reason in es.today.chips)) return null;
  const code = reason as ChipReason;
  const weights = rows.map((r) => r.weight ?? 0);
  const top = Math.max(...weights);
  const offer = target.offer && "sets" in target.offer ? target.offer.sets[0]?.weight : undefined;
  const params = {
    n: rows.filter((r) => r.weight === top).length, total: rows.length, weight: formatNumber(offer ?? 0),
    min: config.repRange.min, max: config.repRange.max,
  };
  return { code, chip: interpolate(es.today.chips[code], params), why: interpolate(es.today.why[code], params) };
}
