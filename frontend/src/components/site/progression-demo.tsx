// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { buildWeightLadder, plateBreakdown, suggestNextTarget, type EquipmentProfile, type RoutineExerciseConfig } from "@matias/engine";
import { es, formatNumber, interpolate } from "@matias/i18n";
import { useState } from "react";
import { Barbell } from "@/components/ui/barbell";
import { MiniStepper } from "@/components/ui/mini-stepper";

const t = es.site.progression;
const DONE_WEIGHT = 60;
/** Se puede probar por fuera del rango: ahí es donde el motor decide algo distinto. */
const REPS_LIMIT = { min: 4, max: 20 };
const RANGE = { min: 8, max: 12 };
const PROFILE: Extract<EquipmentProfile, { equipment: "BARBELL" }> = { equipment: "BARBELL", unit: "KG", barWeight: 20, plates: [2.5, 5, 10, 15, 20] };
const CONFIG: RoutineExerciseConfig = {
  exerciseId: "demo", sets: 3, repRange: RANGE, setScheme: "STRAIGHT", backoffPercent: 10, warmupEnabled: false,
  equipmentType: "BARBELL", measure: "REPS", loadDirection: "ADDED", laterality: "BILATERAL", bodyweightFactor: null,
};

/** El mismo motor de la app, no una simulación: lo que sale aquí es lo que sugeriría en el gimnasio. */
function suggest(reps: number[]) {
  const history = [{ localDate: "2026-01-05", sets: reps.map((r, i) => ({ setNumber: i + 1, weight: DONE_WEIGHT, reps: r })) }];
  return suggestNextTarget(CONFIG, history, buildWeightLadder(history, null), PROFILE, { today: "2026-01-08", phase: null, isDeload: false, fallbackHistory: [], gymReference: null });
}

export function ProgressionDemo() {
  const [reps, setReps] = useState([12, 12, 12]);
  const target = suggest(reps);
  const weight = target.sets[0]?.weight ?? DONE_WEIGHT;
  const why = target.reason === "INCREASE" ? interpolate(t.up, RANGE) : t.hold;
  return (
    <div className="grid w-full overflow-hidden rounded-sheet border border-border bg-surface medium:grid-cols-2">
      <div className="flex flex-col gap-8 p-16 medium:p-24">
        <h3 className="text-label text-text-muted">{interpolate(t.did, { weight: formatNumber(DONE_WEIGHT), unit: es.app.units.KG })}</h3>
        <div className="flex flex-1 flex-col divide-y divide-border [&>*]:flex-1">
          {reps.map((value, i) => (
            <MiniStepper key={i} label={interpolate(t.set, { n: i + 1 })} value={value} min={REPS_LIMIT.min} max={REPS_LIMIT.max} onChange={(next) => setReps(reps.map((r, j) => (j === i ? next : r)))} />
          ))}
        </div>
      </div>
      <div aria-live="polite" className="flex flex-col gap-16 text-center border-t border-border bg-surface-2 p-16 medium:border-t-0 medium:border-l medium:p-24">
        <h3 className="text-label text-text-muted">{t.next}</h3>
        <p className="font-serif text-display"><span key={weight} className="value-roll">{formatNumber(weight)}</span> <span className="text-title-2 text-text-muted">{es.app.units.KG}</span></p>
        <Barbell plates={plateBreakdown(weight, PROFILE) ?? []} className="mx-auto max-w-[440px]" />
        <p className="text-body tabular-nums">{target.sets.map((s) => s.repGoal).join(" · ")} <span className="text-text-muted">{es.app.amount.REPS}</span></p>
        <p className="mx-auto min-h-[72px] max-w-[44ch] text-text-muted">{why}</p>
      </div>
    </div>
  );
}
