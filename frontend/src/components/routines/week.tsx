// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { es, interpolate } from "@matias/i18n";
import type { RoutineView } from "@/lib/routine-data";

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
    <nav aria-label={es.routines.dayPicker} className="flex gap-4 expanded:hidden">
      {days.map((day) => {
        const current = day.id === selected;
        return (
          <button
            key={day.id} type="button" aria-current={current ? "true" : undefined} aria-label={`${dayName(day)}, ${day.title || summary(day)}`} onClick={() => onSelect(day.id)}
            className={`flex h-64 min-w-0 flex-1 flex-col items-center justify-center gap-4 rounded-card border ${current ? "border-accent bg-accent text-accent-contrast" : day.kind === "REST" ? "rest-hatch border-border text-text-muted" : "border-border bg-surface"}`}
          >
            <span className={`rounded-field px-4 text-label ${!current && day.kind === "REST" ? "bg-bg" : ""}`}>{es.app.daysShort[day.dayOfWeek - 1]}</span>
            {day.kind === "WORKOUT" && <span className="text-caption">{day.items.length}</span>}
          </button>
        );
      })}
    </nav>
  );
}

export function WeekList({ days, selected, onSelect }: Props) {
  return (
    <nav aria-label={es.routines.dayPicker} className="hidden w-[260px] shrink-0 expanded:block">
      <ul className="sticky top-32 flex flex-col gap-4">
        {days.map((day) => (
          <li key={day.id}>
            <button
              type="button" aria-current={day.id === selected ? "true" : undefined} onClick={() => onSelect(day.id)}
              className={`flex min-h-64 w-full flex-col justify-center rounded-card border px-16 text-left transition-colors duration-[120ms] ${day.id === selected ? "border-accent bg-surface" : day.kind === "REST" ? "border-transparent hover:bg-surface" : "border-border bg-surface hover:bg-surface-2"} ${day.kind === "REST" ? "text-text-muted" : ""}`}
            >
              <span>{(day.kind === "WORKOUT" && day.title) || dayName(day)}</span>
              <span className="text-label font-normal text-text-muted">{day.kind === "WORKOUT" && day.title ? `${dayName(day)} · ` : ""}{summary(day)}</span>
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
