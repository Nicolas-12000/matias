// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { DEFAULT_PACE, phaseWeightPace } from "@matias/engine";
import { es } from "@matias/i18n";
import { useState } from "react";
import { LineChart } from "@/components/progress/line-chart";
import { Inside, PartFilter, Split } from "@/components/progress/strength-parts";
import { PaceDetail, paceMessage } from "@/components/progress/pace-detail";
import { changeTitle } from "@/components/progress/strength-title";
import { Segmented } from "@/components/ui/choice";
import { Panel } from "@/components/ui/panel";
import type { Group } from "@/lib/exercise-data";
import { expectedFrom } from "@/lib/expected";
import type { Point } from "@/lib/progress-data";
import { shiftDate } from "@/lib/workout-text";

const t = es.site.progress;
const START = "2026-08-03";
const every = (days: number, values: number[]): Point[] => values.map((value, i) => ({ date: shiftDate(START, i * days), value }));

// Doce semanas de ejemplo: la fuerza sube a escalones y el peso baja despacio.
// Cambio del 1RM estimado en %, como lo muestra Progreso: todo el cuerpo y cada parte.
const STRENGTH = every(7, [0, 2.6, 5.3, 5.3, 9.6, 8.3, 11.2, 14.1, 14.1, 17.1, 16.7, 19.7]);
const PARTS = [{ id: "CHEST", factor: 1.2 }, { id: "LEGS", factor: 1.1 }, { id: "SHOULDERS", factor: 0.9 }, { id: "BACK", factor: 0.8 }] as const;
const WEIGHT = every(7, [81.6, 81.3, 80.7, 80.4, 79.8, 79.4, 79, 78.4, 78.1, 77.5, 77.1, 76.6]);
// La misma cuenta que hace la app en una definición con meta de 74 kg.
const PLAN = expectedFrom(WEIGHT.map(({ date, value }) => ({ localDate: date, weightKg: value })), { phase: "CUT", startedOn: START }, 74, "", WEIGHT.at(-1)!.date)!;
const PACE = phaseWeightPace(WEIGHT.map(({ date, value }) => ({ localDate: date, weightKg: value })), "CUT", START, DEFAULT_PACE, WEIGHT.at(-1)!.date);
const BANDS = [{ from: START, to: shiftDate(WEIGHT.at(-1)!.date, 28), kind: "CUT" as const }];
type View = keyof typeof t.views;
const VIEWS = (Object.keys(t.views) as View[]).map((value) => ({ value, label: t.views[value] }));

/** Los mismos gráficos de Progreso, con datos de ejemplo. */
export function ProgressDemo() {
  const [view, setView] = useState<View>("strength");
  const [part, setPart] = useState<Group | null>(null);
  const own = PARTS.find((p) => p.id === part);
  const scaled = (factor: number) => STRENGTH.map((p) => ({ date: p.date, value: Math.round(p.value * factor * 10) / 10 }));
  const points = scaled(own?.factor ?? 1);
  // Como en la app: sin parte elegida se comparan las partes; dentro de una, sus ejercicios.
  const items = own
    ? t.exercises[own.id].map((label, i) => ({ id: label, name: label, points: scaled(own.factor * (i ? 0.85 : 1.15)), onOpen: () => {} }))
    : PARTS.map((p) => ({ id: p.id, name: es.exercises.groups[p.id], points: scaled(p.factor), onOpen: () => setPart(p.id) }));
  const s = es.progress.strength;
  const name = part ? es.exercises.groups[part] : s.subject;
  // Las mismas tarjetas de Progreso, pieza por pieza: aquí no se muestra nada que la app no tenga.
  return (
    <div className="draw-on-view flex w-full min-w-0 flex-col gap-16">
      <p className="text-label font-normal text-text-muted">{t.sample}</p>
      <Segmented label={t.pick} options={VIEWS} value={view} onChange={setView} />
      {view === "strength" ? (
        part && !own ? (
          <Panel about={s.title} title={name}><PartFilter part={part} onPick={setPart} /><p className="text-text-muted">{s.noneInPart}</p></Panel>
        ) : (
          <Panel about={s.title} title={changeTitle(name, points.at(-1)!.value, points)}>
            <PartFilter part={part} onPick={setPart} />
            <Split list={<Inside items={items} />}>
              <p className="text-label text-text-muted">{s.change}</p>
              <LineChart key={part} fill points={points} unit="%" name={`${s.change}, ${name}`} height={320} />
              <p className="max-w-[65ch] text-label font-normal text-text-muted">{s.changeHow}</p>
            </Split>
          </Panel>
        )
      ) : (
        <Panel about={es.progress.body.title} title={es.progress.body.title}>
          <LineChart points={WEIGHT} dots={WEIGHT} goal={74} expected={PLAN} bands={BANDS} unit={`${es.app.units.KG}, ${es.progress.chart.average.toLowerCase()}`} name={es.progress.body.title} height={260} />
          <p>{paceMessage({ ...PACE, phase: "CUT" })}</p>
          {PACE.state !== "INSUFFICIENT" && <PaceDetail pace={PACE} />}
        </Panel>
      )}
    </div>
  );
}
