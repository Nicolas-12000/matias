// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import type { BodyPhase, WeightPace } from "@matias/engine";
import { es, formatNumber, interpolate } from "@matias/i18n";
import type { ReactNode } from "react";

const b = es.progress.body;

/** El mensaje de peso que se ve (REQ-WEIGH-8). */
export function paceMessage(pace: WeightPace & { phase: BodyPhase; strengthAlert?: boolean }): string {
  if (pace.state === "INSUFFICIENT") return b.phasePace.insufficient;
  if (pace.strengthAlert) return es.alerts.FAST_LOSS_WITH_STRENGTH_DROP[0];
  const texts: Partial<Record<typeof pace.state, string>> = b.phasePace[pace.phase];
  return interpolate(texts[pace.state]!, { avg: formatNumber(pace.averageKg), rate: formatNumber(Math.abs(pace.rateKg)) });
}

/** Lo que no es el mensaje principal: la proyección como rango y el ritmo (REQ-WEIGH-8). */
export function PaceDetail({ pace, children }: { pace: { projection: { minKg: number; maxKg: number }; ratePercent: number; rateKg: number }; children?: ReactNode }) {
  return (
    <details>
      <summary className="flex min-h-touch cursor-pointer items-center text-label text-accent">{b.detail}</summary>
      <div className="flex flex-col gap-8 pb-8">
        <p>{interpolate(b.phasePace.projection, { min: formatNumber(pace.projection.minKg), max: formatNumber(pace.projection.maxKg) })}</p>
        <p className="text-text-muted">{interpolate(b.phasePace.rate, { percent: formatNumber(pace.ratePercent), kg: formatNumber(pace.rateKg) })}</p>
        {children}
      </div>
    </details>
  );
}
