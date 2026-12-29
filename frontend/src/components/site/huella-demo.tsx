// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { es } from "@matias/i18n";
import { pawPrint, RING, type Mark } from "@/lib/share/paw-print";

const SIZE = 400;
const sets = (group: Mark["group"], exercise: string, reps: number, efforts: number[]): Mark[] => efforts.map((effort) => ({ group, exercise, effort, reps }));
/** Un día de torso: el mismo cálculo de la app, hecho al construir el sitio. */
const EXAMPLE = [...sets("CHEST", "press", 8, [90, 90, 85, 80]), ...sets("BACK", "remo", 10, [75, 75, 70, 70]), ...sets("SHOULDERS", "militar", 10, [50, 50, 45]), ...sets("BACK", "jalon", 12, [65, 65, 60]), ...sets("ARMS", "curl", 12, [25, 25, 22])];
const at = (value: number) => Math.round(value * SIZE * 5) / 10;

export const HuellaDemo = () => (
  <div className="mx-auto w-full max-w-[400px] rounded-card bg-accent p-32 text-accent-contrast">
    <svg viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label={es.site.huellas.alt} className="w-full">
      {pawPrint(EXAMPLE, "paw").map(({ x, y, r, ring }, i) => (ring
        ? <circle key={i} cx={at(1 + x)} cy={at(1 + y)} r={at(r * (1 - RING / 2))} fill="none" stroke="currentColor" strokeWidth={at(r * RING)} />
        : <circle key={i} cx={at(1 + x)} cy={at(1 + y)} r={at(r)} fill="currentColor" />))}
    </svg>
  </div>
);
