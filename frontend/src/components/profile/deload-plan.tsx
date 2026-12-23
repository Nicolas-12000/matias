// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { es, formatNumber, interpolate } from "@matias/i18n";
import type { WorkoutExercise } from "@matias/local-db";
import { Panel } from "@/components/ui/panel";
import { useLive } from "@/lib/db";
import { loadDeloadPlan, runningDeload } from "@/lib/deload";
import { formatDate } from "@/lib/workout-text";

const t = es.profile.deload;
const planText = ({ target: { sets }, unit, config }: WorkoutExercise) => {
  const amount = `${sets.length} × ${sets[0]?.repGoal ?? config.repRange.min}${config.measure === "SECONDS" ? ` ${es.app.amount.SECONDS}` : ""}`;
  // Con serie tope los pesos bajan: se dicen todos los distintos.
  const weights = [...new Set(sets.map((s) => s.weight))].filter((w): w is number => w !== null && w > 0);
  return weights.length === 0 ? amount : `${amount} · ${weights.map((w) => formatNumber(w)).join(" / ")} ${es.app.units[unit]}`;
};

const warmupText = (n: number) => interpolate(n === 1 ? t.warmup : t.warmups, { n });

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
        <span className="flex shrink-0 flex-col text-right"><span>{planText(e)}</span>{e.warmups.length > 0 && <span className="text-text-muted">{warmupText(e.warmups.length)}</span>}</span>
      </li>
    ))}
  </ul>
);

/** En «Mi rutina», mientras dura la descarga: el día elegido como toca hoy. La rutina de abajo sigue intacta (REQ-ENG-10). */
export function DeloadDayPanel({ dayId, today }: { dayId: string; today: string }) {
  const plan = useLive(async (db) => {
    const [running, days] = await Promise.all([runningDeload(db, today), loadDeloadPlan(db, today)]);
    return running && { until: running.endsOn, day: days.find((d) => d.id === dayId) };
  }, [dayId, today]);
  if (!plan?.day) return null;
  const title = interpolate(t.running, { date: formatDate(plan.until) });
  return (
    <Panel about={t.title} title={title}>
      <p className="text-text-muted">{t.planHelp}</p>
      <Exercises exercises={plan.day.exercises} />
    </Panel>
  );
}
