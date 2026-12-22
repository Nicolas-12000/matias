// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { es, interpolate } from "@matias/i18n";
import type { PlannedRow } from "@matias/local-db";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/choice";
import { MiniStepper } from "@/components/ui/mini-stepper";
import { Sheet } from "@/components/ui/sheet";
import { getDb } from "@/lib/db";
import { removePlan, updatePlan, type PlannedExercise } from "@/lib/routine-data";

const t = es.routines;
const SCHEMES = [{ value: "STRAIGHT", label: t.schemes.STRAIGHT }, { value: "TOP_SET_BACKOFF", label: t.schemes.TOP_SET_BACKOFF }] as const;
const MAX_SETS = 10;
const LIMIT = { REPS: 100, SECONDS: 200 } as const;

/** Cada cambio se guarda solo y siempre es válido: el mínimo nunca pasa del máximo. */
export function PlanSheet({ item: { plan, exercise }, onClose }: { item: PlannedExercise; onClose: () => void }) {
  const save = (changes: Partial<PlannedRow>) => void getDb().then((db) => updatePlan(db, plan, changes));
  const step = exercise.measure === "SECONDS" ? 5 : 1;
  const unit = es.app.amount[exercise.measure];
  const topSet = plan.setScheme === "TOP_SET_BACKOFF";
  return (
    <Sheet title={exercise.name} onClose={onClose}>
      <div className="flex flex-col divide-y divide-border">
        <MiniStepper label={t.sets} value={plan.sets} min={topSet ? 2 : 1} max={MAX_SETS} onChange={(sets) => save({ sets })} />
        <MiniStepper label={`${t.min} (${unit})`} value={plan.repMin} min={step} max={plan.repMax} step={step} onChange={(repMin) => save({ repMin })} />
        <MiniStepper label={`${t.max} (${unit})`} value={plan.repMax} min={plan.repMin} max={LIMIT[exercise.measure]} step={step} onChange={(repMax) => save({ repMax })} />
      </div>
      <div className="flex flex-col gap-8">
        <Segmented label={t.scheme} options={SCHEMES} value={plan.setScheme} onChange={(setScheme) => save({ setScheme, ...(setScheme === "TOP_SET_BACKOFF" && { sets: Math.max(2, plan.sets) }) })} />
        <p className="text-label font-normal text-text-muted">{interpolate(t.schemeHelp[plan.setScheme], { percent: plan.backoffPercent })}</p>
      </div>
      <label className="flex min-h-touch cursor-pointer items-center justify-between gap-12">
        {t.warmups}
        <input type="checkbox" className="size-24" checked={plan.warmupEnabled} onChange={(e) => save({ warmupEnabled: e.target.checked })} />
      </label>
      <Button variant="danger" className="-mx-16 self-start" onClick={() => { onClose(); void getDb().then((db) => removePlan(db, plan.id)); }}>{t.remove}</Button>
    </Sheet>
  );
}
