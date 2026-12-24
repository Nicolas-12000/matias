// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { es, formatNumber, interpolate } from "@matias/i18n";
import type { WorkoutExercise } from "@matias/local-db";
import { useLive } from "@/lib/db";
import { loadDeloadPlan } from "@/lib/deload";
import { planText } from "@/lib/workout-text";

const t = es.profile.deload;
export const deloadSets = ({ target: { sets }, config }: WorkoutExercise) => planText({ sets: sets.length, repRange: { min: sets[0]!.repGoal, max: sets[0]!.repGoal }, measure: config.measure });
// Con serie tope los pesos bajan: se dicen todos los distintos.
const weightsText = ({ target: { sets }, unit }: WorkoutExercise) => {
  const weights = [...new Set(sets.map((s) => s.weight))].filter((w): w is number => w !== null && w > 0);
  return weights.length === 0 ? "" : `${weights.map((w) => formatNumber(w)).join(" / ")} ${es.app.units[unit]}`;
};
const warmupText = (n: number) => interpolate(n === 1 ? t.warmup : t.warmups, { n });

/** Peso y aproximaciones de esa semana, para leerse antes de lo normal: «60 kg · 1 aproximación · ». */
export const deloadDetail = (e: WorkoutExercise) => [weightsText(e), e.warmups.length > 0 && warmupText(e.warmups.length)].filter(Boolean).map((part) => `${part} · `).join("");

/** Lo que va a encontrar en «Hoy» cada día de esa semana, con sus pesos. */
export function DeloadPlan({ today }: { today: string }) {
  const days = useLive((db) => loadDeloadPlan(db, today), [today]);
  if (!days || days.length === 0) return null;
  return (
    <ul className="flex flex-col gap-16">
      {days.map((day) => (
        <li key={day.id} className="flex min-w-0 flex-col gap-4 border-t border-border pt-12">
          <h4 className="text-label">{day.title || es.app.days[day.dayOfWeek - 1]}</h4>
          <Exercises exercises={day.exercises} />
        </li>
      ))}
    </ul>
  );
}

const Exercises = ({ exercises }: { exercises: WorkoutExercise[] }) => (
  <ul className="flex flex-col gap-8 text-label font-normal">
    {exercises.map((e) => (
      <li key={e.exerciseId} className="flex justify-between gap-16">
        <span className="min-w-0 text-text-muted">{e.name}</span>
        <span className="flex shrink-0 flex-col text-right"><span>{[deloadSets(e), weightsText(e)].filter(Boolean).join(" · ")}</span>{e.warmups.length > 0 && <span className="text-text-muted">{warmupText(e.warmups.length)}</span>}</span>
      </li>
    ))}
  </ul>
);
