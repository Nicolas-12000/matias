// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import type { WeightUnit } from "@matias/engine";
import { formatNumber } from "@matias/i18n";
import { plateScale } from "@/lib/plate-size";

const PLATE_GAP = 1;
const [PLATE_HEIGHT, PLATE_WIDTH] = [72, 14];
const [LABEL, DIGIT, LABEL_GAP] = [8, 4.8, 3];
const SHAFT = 36;
const COLLAR = 5;
const MIN_SLEEVE = 56;
const CENTER = 38;

/** La barra con sus discos, cada uno con su tamaño y su número. El texto que la acompaña dice lo mismo. */
export function Barbell({ plates, unit = "KG", className = "" }: { plates: number[]; unit?: WeightUnit; className?: string }) {
  let [end, written] = [SHAFT + COLLAR + PLATE_GAP, 0];
  const placed = plates.map((plate) => {
    const scale = plateScale(plate, unit);
    const [x, width, label] = [end, scale * PLATE_WIDTH, formatNumber(plate)];
    end += width + PLATE_GAP;
    // Los discos van juntos, como en la barra; si un número no cabe bajo el suyo, se corre hacia fuera.
    const room = label.length * DIGIT;
    const labelX = Math.max(x + width / 2, written + LABEL_GAP + room / 2);
    written = labelX + room / 2;
    return { label, labelX, x, width, height: scale * PLATE_HEIGHT };
  });
  const sleeve = Math.max(MIN_SLEEVE, Math.max(end, written) - SHAFT - COLLAR + 8);
  const half = SHAFT + COLLAR + sleeve;
  return (
    <svg viewBox={`${-half} 0 ${2 * half} 88`} className={`w-full ${className}`} aria-hidden>
      <rect x={-SHAFT} y={CENTER - 1.5} width={2 * SHAFT} height={3} className="fill-text-muted" />
      {[1, -1].map((side) => (
        <g key={side}>
          <g transform={`scale(${side} 1)`}>
            <rect x={SHAFT} y={CENTER - 7} width={COLLAR} height={14} rx={1} className="fill-text-muted" />
            <rect x={SHAFT + COLLAR} y={CENTER - 3} width={sleeve} height={6} rx={1} className="fill-border" />
            {placed.map((p, i) => <rect key={`${p.label}-${i}`} x={p.x} y={CENTER - p.height / 2} width={p.width} height={p.height} rx={1.5} className="plate fill-data" />)}
          </g>
          {placed.map((p, i) => <text key={`${p.label}-${i}`} x={side * p.labelX} y={85} textAnchor="middle" fontSize={LABEL} className="fill-text-muted">{p.label}</text>)}
        </g>
      ))}
    </svg>
  );
}
