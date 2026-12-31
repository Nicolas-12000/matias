// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { loadKind } from "@matias/engine";
import { es, interpolate } from "@matias/i18n";
import type { ExerciseRow, PlannedLine } from "@matias/local-db";
import { primaryOf } from "../exercise-data";
import { rangeText, restText } from "../workout-text";

const t = es.share.routine;
const conjunction = new Intl.ListFormat("es", { type: "conjunction" });
/** «pecho, espalda y hombros». */
export const listOf = (items: string[]): string => conjunction.format(items);
export const counted = (n: number, { one, many }: { one: string; many: string }): string => (n === 1 ? one : interpolate(many, { n }));

type Line = { text: string; note?: string };
const sentences = (...parts: Array<string | false | null>) => parts.filter(Boolean).map((p) => (p as string).trim().replace(/\.$/, "")).join(". ") || undefined;

/** Un ejercicio de la rutina, dicho para quien no conoce la app (REQ-SHARE-5). */
export function routineLine({ config, warmups, restSeconds }: PlannedLine, exercise: ExerciseRow, note: string | null): Record<"exercise" | "warmups" | "sets" | "rest", Line> {
  const muscles = listOf(primaryOf(exercise).map((m) => es.routines.muscles[m]));
  // Aquí los porcentajes son del cuerpo con el lastre: escritos en una hoja solo confundirían.
  const bare = warmups.length > 0 && config.equipmentType === "BODYWEIGHT" && loadKind(config) !== "NORMAL";
  return {
    exercise: { text: exercise.name, note: sentences([muscles, t.equipment[config.equipmentType]].filter(Boolean).join(" "), note) },
    warmups: warmups.length === 0 || bare ? { text: t.noWarmups, note: bare ? t.bareWarmup : undefined } : {
      text: counted(warmups.length, t.setCount),
      note: listOf(warmups.map((w) => interpolate(t.warmupStep, w))),
    },
    sets: {
      text: interpolate(t.plan, { sets: counted(config.sets, t.setCount), amount: interpolate(t.amount[config.measure], { range: rangeText(config.repRange).replace(/^de /, "") }) }),
      note: sentences(config.laterality === "UNILATERAL" && t.eachSide, config.setScheme === "TOP_SET_BACKOFF" && interpolate(t.backoff, { percent: config.backoffPercent })),
    },
    rest: { text: restSeconds === 0 ? t.noRest : restText(restSeconds) },
  };
}
