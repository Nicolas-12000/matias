// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { toKg, type WeightUnit } from "@matias/engine";
import { formatNumber } from "@matias/i18n";

const PLATE_GAP = 2;
const PLATE_WIDTH = 14;
const SHAFT = 36;
const COLLAR = 5;
const MIN_SLEEVE = 56;
const CENTER = 38;
/** El disco olímpico más grande: los demás se miden contra él, así un 5 siempre se ve más chico que un 20. */
const FULL_SIZE_KG = 25;

/** La barra con sus discos, cada uno con su tamaño y su número. El texto que la acompaña dice lo mismo. */
export function Barbell({ plates, unit = "KG", className = "" }: { plates: number[]; unit?: WeightUnit; className?: string }) {
  const placed = plates.map((plate, i) => ({
    plate, height: 10 + 62 * Math.min(1, toKg(plate, unit) / FULL_SIZE_KG) ** 0.6, x: SHAFT + COLLAR + PLATE_GAP + i * (PLATE_WIDTH + PLATE_GAP),
  }));
  const sleeve = Math.max(MIN_SLEEVE, plates.length * (PLATE_WIDTH + PLATE_GAP) + 12);
  const half = SHAFT + COLLAR + sleeve;
  return (
    <svg viewBox={`${-half} 0 ${2 * half} 88`} className={`w-full ${className}`} aria-hidden>
      <rect x={-SHAFT} y={CENTER - 1.5} width={2 * SHAFT} height={3} className="fill-text-muted" />
      {[1, -1].map((side) => (
        <g key={side}>
          <g transform={`scale(${side} 1)`}>
            <rect x={SHAFT} y={CENTER - 7} width={COLLAR} height={14} rx={1} className="fill-text-muted" />
            <rect x={SHAFT + COLLAR} y={CENTER - 3} width={sleeve} height={6} rx={1} className="fill-border" />
            {placed.map((p, i) => <rect key={`${p.plate}-${i}`} x={p.x} y={CENTER - p.height / 2} width={PLATE_WIDTH} height={p.height} rx={2} className="plate fill-accent" />)}
          </g>
          {placed.map((p, i) => <text key={`${p.plate}-${i}`} x={side * (p.x + PLATE_WIDTH / 2)} y={85} textAnchor="middle" fontSize={8} className="fill-text-muted">{formatNumber(p.plate)}</text>)}
        </g>
      ))}
    </svg>
  );
}
