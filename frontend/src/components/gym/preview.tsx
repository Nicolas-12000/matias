// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { minimumJump, plateBreakdown, possibleWeights, type EquipmentProfile } from "@matias/engine";
import { es, formatNumber, interpolate } from "@matias/i18n";
import { useState } from "react";
import { platesText } from "@/components/today/exercise-card";
import { Barbell } from "@/components/ui/barbell";
import type { GymView } from "@/lib/gym-data";

const t = es.gym;
const COUNT = 12;
/** Con discos grandes hay huecos entre pesos: se mira más lejos para llenar la lista. */
const LOOKAHEAD = 4;

/** Lo que se marca se ve cargado en la barra: el perfil se comprueba sin tener que entrenar primero. */
export function Preview({ view: { unit, barWeight, plates } }: { view: GymView }) {
  const profile: Extract<EquipmentProfile, { equipment: "BARBELL" }> = { equipment: "BARBELL", unit, barWeight, plates };
  const jump = minimumJump(profile) ?? 0;
  const weights = possibleWeights(profile, barWeight + jump * COUNT * LOOKAHEAD).slice(0, COUNT);
  const [picked, setPicked] = useState<number | null>(null);
  const weight = picked !== null && weights.includes(picked) ? picked : (weights.at(-3) ?? barWeight);
  return (
    <section aria-label={t.preview} className="flex flex-col gap-16 rounded-card border border-border bg-surface p-16 medium:p-24 expanded:sticky expanded:top-[88px] large:top-32">
      <div className="flex items-baseline justify-between gap-12">
        <h2 className="text-title-2">{t.preview}</h2>
        <p className="text-metric whitespace-nowrap"><span key={weight} className="value-roll">{formatNumber(weight)}</span> <span className="text-label text-text-muted">{es.app.units[unit]}</span></p>
      </div>
      <Barbell plates={plateBreakdown(weight, profile) ?? []} unit={unit} />
      <p aria-live="polite" className="text-label text-text-muted">{platesText({ profile }, weight)}</p>
      <div role="group" aria-label={t.buildable} className="grid grid-cols-4 gap-4">
        {weights.map((w) => (
          <button key={w} type="button" aria-pressed={w === weight} onClick={() => setPicked(w)} className={`min-h-touch rounded-field ${w === weight ? "bg-surface-2 text-text" : "text-text-muted"}`}>{formatNumber(w)}</button>
        ))}
      </div>
      <p className="text-label font-normal text-text-muted">{interpolate(t.jump, { jump: formatNumber(jump), unit: es.app.units[unit] })}</p>
    </section>
  );
}
