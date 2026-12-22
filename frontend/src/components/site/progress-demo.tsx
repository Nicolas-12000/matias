// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { es } from "@matias/i18n";
import { useState } from "react";
import { LineChart } from "@/components/progress/line-chart";
import { Segmented } from "@/components/ui/choice";
import { expectedFrom } from "@/lib/expected";
import type { Point } from "@/lib/progress-data";
import { shiftDate } from "@/lib/workout-text";

const t = es.site.progress;
const START = "2026-08-03";
const every = (days: number, values: number[]): Point[] => values.map((value, i) => ({ date: shiftDate(START, i * days), value }));

// Doce semanas de ejemplo: la fuerza sube a escalones y el peso baja despacio.
const STRENGTH = every(7, [76, 78, 80, 80, 83.3, 82.3, 84.5, 86.7, 86.7, 89, 88.7, 91]);
const WEIGHT = every(7, [81.6, 81.4, 80.9, 80.8, 80.2, 80.1, 79.8, 79.2, 79.3, 78.7, 78.5, 78.1]);
// La misma cuenta que hace la app en una definición con meta de 77 kg.
const PLAN = expectedFrom(WEIGHT.map(({ date, value }) => ({ localDate: date, weightKg: value })), { phase: "CUT", startedOn: START }, 77, "", WEIGHT.at(-1)!.date)!;
type View = keyof typeof t.views;
const VIEWS = (Object.keys(t.views) as View[]).map((value) => ({ value, label: t.views[value] }));

/** Los mismos gráficos de Progreso, con datos de ejemplo. */
export function ProgressDemo() {
  const [view, setView] = useState<View>("strength");
  return (
    <div className="flex w-full min-w-0 flex-col gap-24 rounded-sheet border border-border bg-surface p-16 medium:p-24">
      <p className="text-label font-normal text-text-muted">{t.sample}</p>
      <Segmented label={t.pick} options={VIEWS} value={view} onChange={setView} />
      <div key={view} className="flex flex-col gap-16">
        <h3 className="font-serif text-title-2">{t.titles[view]}</h3>
        {view === "weight" && <p className="text-text-muted">{t.expectedNote}</p>}
        {view === "strength"
          ? <LineChart points={STRENGTH} unit={`${es.app.units.KG}, ${es.progress.strength.marks.KG}`} name={t.titles.strength} height={220} />
          : <LineChart points={WEIGHT} dots={WEIGHT} goal={77} expected={PLAN.points} unit={`${es.app.units.KG}, ${es.progress.chart.average.toLowerCase()}`} name={t.titles.weight} height={220} />}
      </div>
    </div>
  );
}
