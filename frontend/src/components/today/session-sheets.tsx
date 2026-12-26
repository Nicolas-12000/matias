// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { es, interpolate } from "@matias/i18n";
import type { WorkoutExercise } from "@matias/local-db";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";

const t = es.today;
export type IncompleteReason = keyof typeof t.incomplete.reasons;

/** Series y ejercicios que faltan, en palabras. */
export function missingText(exercises: WorkoutExercise[]): string {
  const missing = exercises.map((e) => new Set(e.rows.filter((r) => !r.saved).map((r) => r.setNumber)).size).filter((n) => n > 0);
  const sets = missing.reduce((a, b) => a + b, 0);
  return interpolate(t.incomplete.body, {
    sets: sets === 1 ? t.incomplete.set : interpolate(t.incomplete.sets, { n: sets }),
    exercises: missing.length === 1 ? t.incomplete.exercise : interpolate(t.incomplete.exercises, { n: missing.length }),
  });
}

export function IncompleteSheet({ exercises, busy, onClose, onFinish }: {
  exercises: WorkoutExercise[]; busy: boolean; onClose: () => void; onFinish: (reason?: IncompleteReason) => void;
}) {
  const [reason, setReason] = useState<IncompleteReason>();
  return (
    <Sheet title={t.incomplete.title} onClose={onClose}>
      <p>{missingText(exercises)}</p>
      <fieldset className="flex flex-col gap-8">
        <legend className="pb-8 text-label text-text-muted">{t.incomplete.why}</legend>
        <div className="flex flex-wrap gap-8">
          {(Object.keys(t.incomplete.reasons) as IncompleteReason[]).map((code) => (
            <button
              key={code} type="button" aria-pressed={reason === code} onClick={() => setReason(reason === code ? undefined : code)}
              className={`min-h-touch rounded-card border px-16 text-label ${reason === code ? "border-accent bg-surface-2" : "border-border text-text-muted"}`}
            >
              {t.incomplete.reasons[code]}
            </button>
          ))}
        </div>
      </fieldset>
      <div className="flex flex-col gap-8">
        <Button onClick={onClose}>{t.incomplete.back}</Button>
        <Button variant="secondary" busy={busy} onClick={() => onFinish(reason)}>{t.incomplete.confirm}</Button>
      </div>
    </Sheet>
  );
}
