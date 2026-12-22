// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

const PLATE_GAP = 1.5;
const SHAFT = 72;
const MIN_SLEEVE = 56;
const CENTER = 40;

/** La barra con sus discos, a escala relativa. El texto que la acompaña dice lo mismo: aquí es solo apoyo visual. */
export function Barbell({ plates, className = "" }: { plates: number[]; className?: string }) {
  const largest = Math.max(1, ...plates);
  const sized = plates.map((plate) => { const share = Math.sqrt(plate / largest); return { plate, height: 22 + 50 * share, width: 4 + 6 * share }; });
  const used = sized.reduce((sum, p) => sum + p.width + PLATE_GAP, 0);
  const sleeve = Math.max(MIN_SLEEVE, used + 12);
  const half = SHAFT + 5 + sleeve;
  const placed = sized.map((p, i) => ({ ...p, x: SHAFT + 5 + PLATE_GAP + sized.slice(0, i).reduce((sum, q) => sum + q.width + PLATE_GAP, 0) }));
  return (
    <svg viewBox={`${-half} 0 ${2 * half} 80`} className={`w-full ${className}`} aria-hidden>
      <rect x={-SHAFT} y={CENTER - 1.5} width={2 * SHAFT} height={3} className="fill-text-muted" />
      {[1, -1].map((side) => (
        <g key={side} transform={`scale(${side} 1)`}>
          <rect x={SHAFT} y={CENTER - 7} width={5} height={14} rx={1} className="fill-text-muted" />
          <rect x={SHAFT + 5} y={CENTER - 3} width={sleeve} height={6} rx={1} className="fill-border" />
          {placed.map((p, i) => <rect key={`${p.plate}-${i}`} x={p.x} y={CENTER - p.height / 2} width={p.width} height={p.height} rx={1.5} className="plate fill-accent" />)}
        </g>
      ))}
    </svg>
  );
}
