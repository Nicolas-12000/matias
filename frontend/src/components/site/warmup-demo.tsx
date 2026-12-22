// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { computeWarmupSets, plateBreakdown, WARMUP_BY_COUNT, type EquipmentProfile } from "@matias/engine";
import { es, formatNumber, interpolate } from "@matias/i18n";
import { useState } from "react";
import { platesText } from "@/components/today/exercise-card";
import { Barbell } from "@/components/ui/barbell";
import { Segmented } from "@/components/ui/choice";

const t = es.site.warmup;
const PROFILE: Extract<EquipmentProfile, { equipment: "BARBELL" }> = { equipment: "BARBELL", unit: "KG", barWeight: 20, plates: [2.5, 5, 10, 15, 20] };
const WORK = ["60", "80", "100"].map((value) => ({ value, label: `${value} ${es.app.units.KG}` }));

export function WarmupDemo() {
  const [work, setWork] = useState("80");
  const [picked, setPicked] = useState(0);
  const warmups = computeWarmupSets(Number(work), WARMUP_BY_COUNT[3], { steps: [], increment: null }, PROFILE);
  // El último paso es el peso elegido arriba: así se ve que lo de abajo es el camino hasta él.
  const steps = [...warmups.map((w) => ({ weight: w.weight, note: `× ${w.reps}` })), { weight: Number(work), note: t.goal }];
  const current = steps[picked] ?? steps[0]!;
  return (
    <div className="flex w-full flex-col gap-24 rounded-sheet border border-border bg-surface p-16 medium:p-24">
      <div className="flex flex-col gap-8">
        <p aria-hidden className="font-medium">{t.work}</p>
        <Segmented label={t.work} options={WORK} value={work} onChange={(next) => { setWork(next); setPicked(0); }} />
      </div>
      <div className="flex flex-col gap-8">
        <p className="font-medium">{t.steps}</p>
        <ol aria-label={interpolate(t.pick, { weight: work, unit: es.app.units.KG })} className="flex gap-4">
          {steps.map((step, i) => (
            <li key={step.weight} className="flex-1">
              <button type="button" aria-pressed={step === current} onClick={() => setPicked(i)} className={`flex min-h-64 w-full flex-col items-center justify-center rounded-card border transition-colors duration-[200ms] ${step === current ? "border-accent" : "border-border text-text-muted hover:bg-surface-2"}`}>
                <span className="text-title-2 tabular-nums">{formatNumber(step.weight)}</span>
                <span className="text-label font-normal text-text-muted">{step.note}</span>
              </button>
            </li>
          ))}
        </ol>
      </div>
      <div aria-live="polite" className="flex flex-col gap-8 text-center">
        <Barbell plates={plateBreakdown(current.weight, PROFILE) ?? []} />
        <p><span className="font-medium">{formatNumber(current.weight)} {es.app.units.KG}</span> <span className="text-text-muted">· {platesText({ profile: PROFILE }, current.weight)}</span></p>
      </div>
    </div>
  );
}
