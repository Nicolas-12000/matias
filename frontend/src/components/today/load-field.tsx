// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import type { LoadKind, WeightUnit } from "@matias/engine";
import { es, parseNumber } from "@matias/i18n";
import { NumberStepper } from "@/components/ui/number-stepper";
import { loadLabel, looksLikeBodyWeight } from "@/lib/load-text";

/** El campo del peso con su nombre: Peso, Lastre o Ayuda. Avisa si parece el peso corporal, sin bloquear (REQ-BODYLOAD-5). */
export function LoadField({ kind, unit, bodyWeightKg, text, error, onText, onStep }: {
  kind: LoadKind; unit: WeightUnit; bodyWeightKg: number | null; text: string; error: string | null; onText: (text: string) => void; onStep: (value: number, direction: 1 | -1) => number;
}) {
  return (
    <>
      <NumberStepper label={loadLabel(kind)} unit={es.app.units[unit]} text={text} onText={onText} error={error} onStep={onStep} />
      {looksLikeBodyWeight(kind, parseNumber(text), unit, bodyWeightKg) && <p role="status" className="text-center text-label font-normal text-warning">{es.today.load.tooMuch}</p>}
    </>
  );
}
