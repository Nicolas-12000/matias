// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { Check } from "@phosphor-icons/react/dist/ssr/Check";
import { Pause } from "@phosphor-icons/react/dist/ssr/Pause";
import { SavedWhere } from "@/components/account/saved-where";
import { es, interpolate } from "@matias/i18n";
import { weekText } from "@/lib/pause-text";
import type { TodayData } from "@/lib/today-data";
import { dayOfWeek } from "@/lib/workout-text";

const t = es.today.week;
const detail = (d: TodayData["days"][number]) =>
  d.kind === "REST" ? es.today.picker.rest : d.title || (d.exercises === 1 ? es.today.picker.oneExercise : interpolate(es.today.picker.exercises, { n: d.exercises }));

/** Cómo está un día de la semana. Entrenar en un día en pausa lo marca como entrenado. */
export function dayState({ trainedDays, pausedDays }: Pick<TodayData, "trainedDays" | "pausedDays">, d: TodayData["days"][number]): "done" | "paused" | "rest" | "planned" {
  if (trainedDays.includes(d.dayOfWeek)) return "done";
  if (pausedDays.includes(d.dayOfWeek)) return "paused";
  return d.kind === "REST" ? "rest" : "planned";
}

const MARKS = { done: <Check size={16} weight="bold" className="text-success" />, paused: <Pause size={12} weight="fill" className="text-data" />, rest: null };

/** La semana antes de entrenar: qué va, qué falta y qué toca. Tocar un día lo elige. */
export function WeekOverview({ data, onPick }: { data: TodayData; onPick: (id: string) => void }) {
  const now = dayOfWeek();
  return (
    <section aria-label={t.label} className="flex flex-col gap-8">
      <div className="flex gap-4 medium:gap-8">
        {data.days.map((d) => {
          const mark = dayState(data, d);
          const day = es.app.days[d.dayOfWeek - 1]!;
          const state = interpolate(t[mark], { day });
          const text = d.kind === "REST" ? state : `${state}, ${detail(d)}`;
          return (
            <button
              key={d.id} type="button" onClick={() => onPick(d.id)} aria-current={d.id === data.day?.id ? "true" : undefined}
              className={`flex h-[60px] min-w-0 flex-1 flex-col items-center justify-center gap-4 rounded-card expanded:h-[72px] expanded:items-start expanded:px-16 expanded:hover:bg-surface-2 border transition-colors duration-[120ms] active:bg-surface-2 ${d.id === data.day?.id ? "border-accent" : "border-border"} ${mark === "rest" ? "rest-hatch" : "bg-surface"}`}
            >
              <span className="sr-only">{d.dayOfWeek === now ? `${text}, ${t.today}` : text}</span>
              <span aria-hidden className={`rounded-field px-4 text-label ${d.dayOfWeek === now ? "text-text underline decoration-2 underline-offset-4" : "text-text-muted"} ${mark === "rest" ? "bg-bg" : ""} expanded:-mx-4`}><span className="expanded:hidden">{es.app.daysShort[d.dayOfWeek - 1]}</span><span className="hidden expanded:inline">{day}</span></span>
              <span aria-hidden className="flex h-16 max-w-full items-center text-caption text-text-muted">{mark === "planned" ? <span className="expanded:hidden">{d.exercises}</span> : MARKS[mark]}<span className={`hidden max-w-full truncate ${mark === "done" || mark === "paused" ? "ml-4 large:inline" : "expanded:inline"}`}>{detail(d)}</span></span>
            </button>
          );
        })}
      </div>
      <div className="flex items-center justify-between gap-12 text-caption text-text-muted"><span>{weekText(t.progress, data)}</span><SavedWhere /></div>
    </section>
  );
}
