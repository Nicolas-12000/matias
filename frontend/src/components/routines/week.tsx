// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { es, interpolate } from "@matias/i18n";
import type { RoutineView } from "@/lib/routine-data";
import { planText } from "@/lib/workout-text";

type Props = { days: RoutineView["days"]; selected: string; onSelect: (id: string) => void };
type Day = RoutineView["days"][number];

const dayName = (day: Day) => es.app.days[day.dayOfWeek - 1]!;
const summary = (day: Day) => {
  if (day.kind === "REST") return es.routines.rest;
  return day.items.length === 1 ? es.today.picker.oneExercise : interpolate(es.today.picker.exercises, { n: day.items.length });
};

/** La semana de un vistazo: el descanso va rayado, el entreno lleno (DESIGN.md §6.2). */
export function WeekStrip({ days, selected, onSelect }: Props) {
  return (
    <nav aria-label={es.routines.dayPicker} className="flex gap-4 medium:hidden">
      {days.map((day) => {
        const current = day.id === selected;
        return (
          <button
            key={day.id} type="button" aria-current={current ? "true" : undefined} onClick={() => onSelect(day.id)}
            className={`flex h-64 min-w-0 flex-1 flex-col items-center justify-center gap-4 rounded-card border ${current ? "border-accent bg-accent text-accent-contrast" : day.kind === "REST" ? "rest-hatch border-border text-text-muted" : "border-border bg-surface"}`}
          >
            <span className="sr-only">{dayName(day)}, {day.title || summary(day)}</span>
            <span aria-hidden className={`rounded-field px-4 text-label ${!current && day.kind === "REST" ? "bg-bg" : ""}`}>{es.app.daysShort[day.dayOfWeek - 1]}</span>
            {day.kind === "WORKOUT" && <span aria-hidden className="text-caption">{day.items.length}</span>}
          </button>
        );
      })}
    </nav>
  );
}

/** Más filas romperían el alto común de las columnas: el resto se cuenta y se ve al abrir el día. */
const BOARD_ROWS = 6;

/** La semana completa desde tablet: cada día con sus ejercicios. En una fila si caben los siete; si no, cuatro arriba y tres abajo. */
export function WeekBoard({ days, selected, onSelect }: Props) {
  return (
    <nav aria-label={es.routines.dayPicker} className="hidden gap-8 medium:flex medium:flex-wrap large:min-h-[280px] large:flex-nowrap">
      {days.map((day) => {
        const current = day.id === selected;
        const rest = day.kind === "REST";
        const hidden = day.items.length - BOARD_ROWS;
        return (
          <button
            key={day.id} type="button" aria-current={current ? "true" : undefined} onClick={() => onSelect(day.id)}
            className={`flex min-w-0 flex-col gap-12 rounded-card border p-12 text-left min-h-[136px] flex-[1_1_22%] ${rest ? "rest-hatch large:flex-[2]" : "bg-surface large:flex-[3]"} ${current ? "border-accent" : "border-border"}`}
          >
            <span className="sr-only">{dayName(day)}, {day.title || summary(day)}</span>
            <span aria-hidden className={`flex max-w-full flex-col ${rest ? "self-start rounded-field bg-bg px-4" : ""}`}>
              <span className="text-label text-text-muted">{dayName(day)}</span>
              <span className={rest ? "text-text-muted" : "truncate font-serif text-title-2"}>{rest ? es.routines.rest : day.title || es.routines.workout}</span>
            </span>
            {!rest && (day.items.length === 0 ? <span aria-hidden className="text-label font-normal text-text-muted">{es.routines.noExercisesShort}</span> : (
              <span aria-hidden className="flex flex-col gap-8">
                {day.items.slice(0, hidden === 1 ? BOARD_ROWS + 1 : BOARD_ROWS).map(({ plan, exercise }) => (
                  <span key={plan.id} className="flex flex-col text-label">
                    <span className="truncate">{exercise.name}</span>
                    <span className="font-normal text-text-muted">{planText({ sets: plan.sets, repRange: { min: plan.repMin, max: plan.repMax }, measure: exercise.measure })}</span>
                  </span>
                ))}
                {hidden > 1 && <span className="text-label font-normal text-text-muted">{interpolate(es.routines.moreExercises, { n: hidden })}</span>}
              </span>
            ))}
          </button>
        );
      })}
    </nav>
  );
}
