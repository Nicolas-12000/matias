// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { es } from "@matias/i18n";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { useGetDb } from "@/lib/db";
import { removePlan, updatePlan, type PlannedExercise } from "@/lib/routine-data";
import { PlanFields } from "./plan-fields";

/** Cada cambio se guarda solo. */
export function PlanSheet({ item: { plan, exercise }, onClose }: { item: PlannedExercise; onClose: () => void }) {
  const getDb = useGetDb();
  return (
    <Sheet title={exercise.name} onClose={onClose}>
      <PlanFields plan={plan} measure={exercise.measure} onChange={(changes) => void getDb().then((db) => updatePlan(db, plan, changes))} />
      <Button variant="danger" className="-mx-16 self-start" onClick={() => { onClose(); void getDb().then((db) => removePlan(db, plan.id)); }}>{es.routines.remove}</Button>
    </Sheet>
  );
}
