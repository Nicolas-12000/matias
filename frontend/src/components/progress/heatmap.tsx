// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { es, interpolate } from "@matias/i18n";
import { useState, type PointerEvent } from "react";
import type { Consistency, HeatDay } from "@/lib/progress-data";
import { formatDate } from "@/lib/workout-text";

const t = es.progress.consistency;
const LEVELS = 4;
const SURFACE: Partial<Record<HeatDay["kind"], string>> = { rest: "heat-rest", paused: "heat-paused", empty: "bg-surface-2" };

const describe = (day: HeatDay): string => {
  if (day.kind === "rest") return t.rest;
  if (day.kind === "paused") return t.pausedDay;
  if (day.kind !== "done") return t.empty;
  const sets = day.sets === 1 ? t.oneSet : interpolate(t.done, { sets: day.sets });
  return day.title ? `${day.title} · ${sets}` : sets;
};

/** Dieciséis semanas de un vistazo. El descanso va rayado: nunca se ve como una falta (DESIGN.md §8). */
export function Heatmap({ weeks, mostSets }: Pick<Consistency, "weeks" | "mostSets">) {
  const [picked, setPicked] = useState<HeatDay | null>(null);
  const days = weeks.flat();
  const level = (day: HeatDay) => Math.max(1, Math.ceil((day.sets / mostSets) * LEVELS));
  const pick = (e: PointerEvent) => {
    const cell = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-date]");
    const day = days.find((d) => d.date === cell?.dataset.date);
    if (day && day.kind !== "future") setPicked(day);
  };
  const trained = days.filter((d) => d.kind === "done");
  const paused = days.filter((d) => d.kind === "paused").length;
  const label = interpolate(t.label, { n: trained.length });
  const shown = picked ?? trained.at(-1);
  return (
    <div className="flex w-full max-w-[720px] flex-col gap-12">
      <p className="min-h-[20px] text-label text-text-muted">{shown && <><span className="text-text">{formatDate(shown.date, "long")}</span> · {describe(shown)}</>}</p>
      <div className="flex gap-8">
        <div aria-hidden className="grid grid-rows-7 gap-4 text-caption text-text-muted">{es.app.daysShort.map((d) => <span key={d} className="flex items-center">{d}</span>)}</div>
        <div role="img" aria-label={paused > 0 ? interpolate(t.labelPaused, { label, n: paused }) : label} onPointerDown={pick} onPointerMove={pick} onPointerLeave={() => setPicked(null)} className="grid flex-1 touch-pan-y grid-flow-col grid-cols-[repeat(16,minmax(0,1fr))] grid-rows-7 gap-4">
          {days.map((d) => (
            <span
              key={d.date} data-date={d.date} data-level={d.kind === "done" ? level(d) : undefined}
              className={`heat aspect-square rounded-[4px] ${SURFACE[d.kind] ?? ""} ${picked?.date === d.date ? "outline-2 outline-text" : ""}`}
            />
          ))}
        </div>
      </div>
      <div aria-hidden className="flex flex-wrap items-center justify-between gap-x-12 gap-y-8 text-caption text-text-muted">
        <span className="flex items-center gap-8">
          <span className="heat-rest size-12 rounded-[3px]" /><span className="mr-8">{t.rest}</span>
          {paused > 0 && <><span className="heat-paused size-12 rounded-[3px]" /><span>{t.pausedDay}</span></>}
        </span>
        <span className="flex items-center gap-4">
          <span className="mr-4">{t.less}</span>
          {[1, 2, 3, 4].map((n) => <span key={n} data-level={n} className="heat size-12 rounded-[3px]" />)}
          <span className="ml-4">{t.more}</span>
        </span>
      </div>
    </div>
  );
}
