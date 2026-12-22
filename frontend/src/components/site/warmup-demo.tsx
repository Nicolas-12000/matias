// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { computeWarmupSets, plateBreakdown, type EquipmentProfile } from "@matias/engine";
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
  const [picked, setPicked] = useState(1);
  const warmups = computeWarmupSets(Number(work), "FULL", { steps: [], increment: null }, PROFILE);
  const current = warmups[Math.min(picked, warmups.length - 1)];
  return (
    <div className="flex w-full flex-col gap-24 rounded-sheet border border-border bg-surface p-16 medium:p-24">
      <Segmented label={t.work} options={WORK} value={work} onChange={setWork} />
      {current && (
        <div aria-live="polite" className="flex flex-col gap-8">
          <Barbell plates={plateBreakdown(current.weight, PROFILE) ?? []} />
          <p className="text-center text-label text-text-muted">{platesText({ profile: PROFILE }, current.weight)}</p>
        </div>
      )}
      <ol aria-label={interpolate(t.pick, { weight: work, unit: es.app.units.KG })} className="grid grid-cols-4 gap-4">
        {warmups.map((w, i) => (
          <li key={w.weight}>
            <button type="button" aria-pressed={w === current} onClick={() => setPicked(i)} className={`flex min-h-64 w-full flex-col items-center justify-center rounded-card ${w === current ? "bg-surface-2" : "text-text-muted"}`}>
              <span className="text-title-2 tabular-nums">{formatNumber(w.weight)}</span>
              <span className="text-label font-normal text-text-muted">× {w.reps}</span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}
