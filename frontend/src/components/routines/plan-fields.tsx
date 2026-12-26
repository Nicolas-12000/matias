// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { restAfterSet } from "@matias/engine";
import { es, interpolate } from "@matias/i18n";
import type { ExerciseRow } from "@matias/local-db";
import { Segmented } from "@/components/ui/choice";
import { MiniStepper } from "@/components/ui/mini-stepper";
import type { Plan } from "@/lib/routine-data";
import { restText } from "@/lib/workout-text";

const t = es.routines;
const SCHEMES = [{ value: "STRAIGHT", label: t.schemes.STRAIGHT }, { value: "TOP_SET_BACKOFF", label: t.schemes.TOP_SET_BACKOFF }] as const;
const WARMUPS = ["auto", "0", "1", "2", "3", "4"].map((value) => ({ value, label: value === "auto" ? t.warmupsAuto : value }));
const REST = (["auto", "own", "none"] as const).map((value) => ({ value, label: t.restModes[value] }));
const MAX_SETS = 10;
const LIMIT = { REPS: 100, SECONDS: 200 } as const;

/** En el orden en que se entrena: aproximaciones, series efectivas, descanso y la clave. Cada cambio es válido: el mínimo nunca pasa del máximo. */
export function PlanFields({ plan, measure, compound, warmupsToday, onChange }: { plan: Plan; measure: ExerciseRow["measure"]; /** Mueve más de un músculo: cambia el descanso automático. */ compound: boolean; /** Cómo saldrían hoy, con sus pesos. */ warmupsToday?: string; onChange: (changes: Partial<Plan>) => void }) {
  const step = measure === "SECONDS" ? 5 : 1;
  const unit = es.app.amount[measure];
  const restMode = plan.restSeconds == null ? "auto" : plan.restSeconds === 0 ? "none" : "own";
  const automatic = restAfterSet({ measure, repRange: { min: plan.repMin, max: plan.repMax } }, { chosen: null, compound, isWarmup: false });
  const rest = plan.restSeconds ?? automatic;
  const topSet = plan.setScheme === "TOP_SET_BACKOFF";
  return (
    <div className="flex flex-col gap-16">
      <div className="flex flex-col gap-8">
        <h3 aria-hidden className="font-medium">{t.warmups}</h3>
        <Segmented
          compact label={t.warmups} options={WARMUPS} value={plan.warmupEnabled ? String(plan.warmupSets ?? "auto") : "0"}
          onChange={(v) => onChange({ warmupEnabled: v !== "0", warmupSets: v === "auto" || v === "0" ? null : Number(v) })}
        />
        <p className="text-label font-normal text-text-muted">{warmupsToday ?? t.warmupsHelp}</p>
      </div>
      <h3 className="-mb-12 border-t border-border pt-16 font-medium">{t.workSets}</h3>
      <div className="flex flex-col divide-y divide-border">
        <MiniStepper label={t.sets} value={plan.sets} min={topSet ? 2 : 1} max={MAX_SETS} onChange={(sets) => onChange({ sets })} />
        <MiniStepper label={`${t.min} (${unit})`} value={plan.repMin} min={step} max={plan.repMax} step={step} onChange={(repMin) => onChange({ repMin })} />
        <MiniStepper label={`${t.max} (${unit})`} value={plan.repMax} min={plan.repMin} max={LIMIT[measure]} step={step} onChange={(repMax) => onChange({ repMax })} />
      </div>
      <div className="flex flex-col gap-8">
        <Segmented label={t.scheme} options={SCHEMES} value={plan.setScheme} onChange={(setScheme) => onChange({ setScheme, ...(setScheme === "TOP_SET_BACKOFF" && { sets: Math.max(2, plan.sets) }) })} />
        <p className="text-label font-normal text-text-muted">{interpolate(t.schemeHelp[plan.setScheme], { percent: plan.backoffPercent })}</p>
      </div>
      <div className="flex flex-col gap-8 border-t border-border pt-16">
        <h3 aria-hidden className="font-medium">{t.restBetween}</h3>
        <Segmented label={t.restBetween} options={REST} value={restMode} onChange={(mode) => onChange({ restSeconds: { auto: null, own: automatic, none: 0 }[mode] })} />
        {restMode !== "none" && <MiniStepper label={t.restSeconds} value={rest} min={15} max={600} step={15} onChange={(restSeconds) => onChange({ restSeconds })} />}
        <p className="text-label font-normal text-text-muted">{interpolate(t.restHelp[restMode], { time: restText(rest) })}{restMode !== "none" && plan.warmupEnabled && ` ${t.restWarmups}`}</p>
      </div>
      <label className="flex flex-col gap-4">
        {t.note}
        {/* Se guarda al salir del campo: una operación por nota, no una por letra. */}
        <textarea
          key={plan.note ?? ""} defaultValue={plan.note ?? ""} maxLength={200} rows={2} placeholder={t.notePlaceholder}
          onBlur={(e) => { const note = e.target.value.trim() || null; if (note !== (plan.note ?? null)) onChange({ note }); }}
          className="rounded-field border border-border bg-surface px-12 py-8 placeholder:text-text-muted"
        />
      </label>
    </div>
  );
}
