// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { es } from "@matias/i18n";
import { fingerprint, type Mark } from "@/lib/share/fingerprint";

const SIZE = 400;
const [STEPS, RINGS] = [64, 20];
const sets = (group: Mark["group"], exercise: string, n: number): Mark[] => Array.from({ length: n }, () => ({ group, exercise, load: 500 }));
/** Dos semanas de torso y pierna: el mismo cálculo de la app, hecho al construir el sitio. */
const EXAMPLE = [...sets("CHEST", "press", 5), ...sets("BACK", "remo", 6), ...sets("LEGS", "sentadilla", 9), ...sets("SHOULDERS", "militar", 4), ...sets("ARMS", "curl", 5), ...sets("LEGS", "peso muerto", 6), ...sets("CORE", "plancha", 3), ...sets("BACK", "dominadas", 5)];
const PATHS = fingerprint(EXAMPLE, STEPS, RINGS).map((ring) => `M${ring.map((r, s) => {
  const angle = (s / STEPS) * 2 * Math.PI;
  return `${Math.round(SIZE / 2 + r * 184 * Math.cos(angle))} ${Math.round(SIZE / 2 + r * 184 * Math.sin(angle))}`;
}).join("L")}Z`);

export const HuellaDemo = () => (
  <div className="mx-auto w-full max-w-[400px] rounded-card bg-data p-32 text-accent-contrast">
    <svg viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label={es.site.huellas.alt} className="w-full">
      <path d={PATHS.join("")} fill="none" stroke="currentColor" strokeWidth={2} strokeLinejoin="round" />
    </svg>
  </div>
);
