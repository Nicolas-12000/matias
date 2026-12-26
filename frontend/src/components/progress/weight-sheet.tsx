// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { es, formatNumber, parseNumber } from "@matias/i18n";
import { useState } from "react";
import { newId } from "@matias/local-db";
import { Button } from "@/components/ui/button";
import { NumberStepper } from "@/components/ui/number-stepper";
import { Sheet } from "@/components/ui/sheet";
import { write } from "@/lib/db";
import { useBusy } from "@/lib/use-busy";

const t = es.progress.body;
const DEFAULT_KG = 70;
export const MIN_KG = 20;
export const MAX_KG = 400;

/** Peso con pasos de 0,1 kg. Sirve para el peso del día y para la meta. */
export function WeightForm({ initial, label, submit, onSave, children }: {
  initial: number | null; label: string; submit: string; onSave: (kg: number) => Promise<unknown>; children?: React.ReactNode;
}) {
  const [text, setText] = useState(formatNumber(initial ?? DEFAULT_KG));
  const [checked, setChecked] = useState(false);
  const [busy, run] = useBusy();
  const kg = parseNumber(text);
  const ok = kg !== null && kg >= MIN_KG && kg <= MAX_KG;
  return (
    <form noValidate className="flex flex-col gap-24" onSubmit={(e) => { e.preventDefault(); setChecked(true); if (ok) void run(() => onSave(Math.round(kg * 10) / 10)); }}>
      <NumberStepper label={label} unit={es.app.units.KG} text={text} onText={setText} onStep={(v, d) => Math.round((v + d * 0.1) * 10) / 10} error={checked && !ok ? t.invalid : null} />
      {children}
      <Button type="submit" busy={busy}>{submit}</Button>
    </form>
  );
}

export function LogWeightSheet({ latest, today, onClose }: { latest: number | null; today: string; onClose: () => void }) {
  const [date, setDate] = useState(today);
  const [wrongDate, setWrongDate] = useState(false);
  return (
    <Sheet title={t.log} onClose={onClose}>
      <WeightForm
        initial={latest} label={t.weight} submit={es.app.save}
        // Un registro por día: la llave natural convierte un segundo guardado en una corrección.
        onSave={async (weightKg) => {
          if (!date || date > today) return setWrongDate(true);
          await write("bodyWeightEntry", newId(), { localDate: date, weightKg });
          onClose();
        }}
      >
        <label className="flex flex-col gap-4 text-label text-text-muted">
          {t.when}
          <input type="date" value={date} max={today} aria-invalid={wrongDate || undefined} onChange={(e) => { setDate(e.target.value); setWrongDate(false); }} className="min-h-touch rounded-field bg-surface-2 px-12 text-body font-normal text-text" />
          {wrongDate && <span role="alert" className="text-danger">{t.invalidDate}</span>}
        </label>
      </WeightForm>
    </Sheet>
  );
}
