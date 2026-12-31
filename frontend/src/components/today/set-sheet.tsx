// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { es, formatNumber, interpolate, parseNumber } from "@matias/i18n";
import { adjacentWeight, type WorkoutExercise, type WorkoutRow } from "@matias/local-db";
import { useState } from "react";
import { loadKind, plateBreakdown } from "@matias/engine";
import { Barbell } from "@/components/ui/barbell";
import { Button } from "@/components/ui/button";
import { NumberStepper } from "@/components/ui/number-stepper";
import { Sheet } from "@/components/ui/sheet";
import { LoadField } from "./load-field";
import { platesText } from "./exercise-card";

const t = es.today.sheet;
const AMOUNT_STEP = { REPS: 1, SECONDS: 5 } as const;

type Props = {
  exercise: WorkoutExercise; row: WorkoutRow; busy: boolean; onClose: () => void;
  onSave: (weight: number, amount: number) => void; onRemove?: () => void;
  /** Solo pregunta con cuánto se va a trabajar, sin guardar ninguna serie. */
  work?: boolean;
};

/** Corregir una serie con dos controles grandes. Sin peso todavía, arranca en la barra vacía o en el primer salto. */
export function SetSheet({ exercise, row, busy, work = false, onClose, onSave, onRemove }: Props) {
  const { profile, step, config, unit } = exercise;
  const start = row.weight ?? (profile?.equipment === "BARBELL" ? profile.barWeight : profile?.equipment === "DUMBBELL" ? Math.min(...profile.rack) : step);
  const [weightText, setWeight] = useState(formatNumber(start));
  const [amountText, setAmount] = useState(String(row.saved?.amount ?? row.goal));
  const [checked, setChecked] = useState(false);

  const weight = parseNumber(weightText);
  const amount = parseNumber(amountText);
  const weightOk = weight !== null && weight <= 1000;
  const amountOk = amount !== null && Number.isInteger(amount) && amount <= 200;
  const plates = weightOk ? platesText(exercise, weight) : null;
  const loaded = weightOk && profile?.equipment === "BARBELL" ? plateBreakdown(weight, profile) : null;
  const side = row.side ? ` ${es.app.sides[row.side]}` : "";

  return (
    <Sheet title={work ? es.today.work.title : `${interpolate(row.isWarmup ? es.today.warmup.one : t.title, { n: row.setNumber })}${side}`} onClose={onClose}>
      {work && <p className="max-w-[65ch] text-text-muted">{es.today.work.help}</p>}
      <form
        noValidate className="flex flex-col gap-24"
        onSubmit={(e) => {
          e.preventDefault();
          setChecked(true);
          if (weightOk && amountOk && !busy) onSave(weight, amount);
        }}
      >
        <div className="flex flex-col gap-4">
          <LoadField
            kind={loadKind(config)} unit={unit} bodyWeightKg={exercise.bodyWeightKg} text={weightText} onText={setWeight} error={checked && !weightOk ? t.invalidWeight : null}
            onStep={(value, direction) => adjacentWeight(exercise, value, direction)}
          />
          {profile?.equipment === "BARBELL" && <Barbell plates={loaded ?? []} unit={profile.unit} className={`mx-auto max-w-[320px] ${loaded ? "" : "opacity-40"}`} />}
          {plates && <p className="text-center text-label text-text-muted" aria-live="polite">{plates}</p>}
        </div>
        {!work && <NumberStepper
          label={es.app.amount[config.measure]} text={amountText} onText={setAmount} error={checked && !amountOk ? t.invalidAmount : null}
          onStep={(value, direction) => Math.min(200, Math.max(0, value + direction * AMOUNT_STEP[config.measure]))}
        />}
        <div className="flex flex-col gap-4">
          <Button type="submit" busy={busy} className="min-h-[56px] text-body!">{work ? es.today.work.save : interpolate(row.isWarmup ? es.today.warmup.markSet : es.today.markSet, { n: `${row.setNumber}${side}` })}</Button>
          {row.saved && onRemove && <Button variant="danger" busy={busy} onClick={onRemove}>{t.remove}</Button>}
        </div>
      </form>
    </Sheet>
  );
}
