// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { es, formatNumber, interpolate } from "@matias/i18n";
import type { WorkoutExercise } from "@matias/local-db";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { useGetDb, useLive } from "@/lib/db";
import { previewExercise } from "@/lib/deload";
import { removePlan, updatePlan, type PlannedExercise } from "@/lib/routine-data";
import { localDate } from "@/lib/workout-text";
import { PlanFields } from "./plan-fields";

const t = es.today.editPlan;

function warmupsToday({ warmups, asksWorkWeight, unit }: WorkoutExercise): string {
  if (asksWorkWeight) return t.needsWeight;
  if (warmups.length === 0) return t.none;
  return interpolate(t.preview, { steps: warmups.map((w) => `${formatNumber(w.weight ?? 0)} ${es.app.units[unit]} × ${w.goal}`).join(", ") });
}

/** Cada cambio se guarda solo. `removable` es falso en «Hoy»: ahí se ajusta, no se desarma el día. */
export function PlanSheet({ item: { plan, exercise }, removable = true, onClose }: { item: PlannedExercise; removable?: boolean; onClose: () => void }) {
  const getDb = useGetDb();
  const preview = useLive((db) => previewExercise(db, localDate(), plan), [plan.id]);
  return (
    <Sheet title={exercise.name} onClose={onClose}>
      {preview?.target.reason === "DELOAD" && <p className="text-label font-normal text-text-muted">{t.deload}</p>}
      <PlanFields plan={plan} measure={exercise.measure} warmupsToday={preview ? warmupsToday(preview) : undefined} onChange={(changes) => void getDb().then((db) => updatePlan(db, plan, changes))} />
      {removable && <Button variant="danger" className="-mx-16 self-start" onClick={() => { onClose(); void getDb().then((db) => removePlan(db, plan.id)); }}>{es.routines.remove}</Button>}
    </Sheet>
  );
}
