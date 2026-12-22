// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import type { CSSProperties } from "react";

type Group = { id: string; done: boolean[] };

// Un cruce de la correa: dos cabos que se cruzan una vez. Lado a lado forman una trenza continua.
const STRANDS = ["M0 2 C5 2 5 10 10 10", "M0 10 C5 10 5 2 10 2"];

/** Más ancho, el cruce se estira y deja de leerse como trenza. */
const CROSSING_MAX_PX = 40;

/** La correa de Matías como progreso: un cruce por serie, un tramo por ejercicio (DESIGN.md §6.1.1). */
export function Braid({ groups, label, className = "h-12" }: { groups: Group[]; label?: string; className?: string }) {
  const all = groups.flatMap((g) => g.done);
  const progress = label === undefined
    ? { "aria-hidden": true }
    : { role: "progressbar", "aria-valuemin": 0, "aria-valuemax": all.length, "aria-valuenow": all.filter(Boolean).length, "aria-valuetext": label, "aria-label": label };
  return (
    <div className="braid flex w-full gap-8" {...progress}>
      {groups.map((group) => (
        <div key={group.id} className="flex min-w-0" style={{ flexGrow: group.done.length, flexBasis: 0, maxWidth: group.done.length * CROSSING_MAX_PX }}>
          {group.done.map((done, i) => (
            <svg key={i} viewBox="0 0 10 12" preserveAspectRatio="none" data-done={done} aria-hidden className={`min-w-0 flex-1 overflow-visible ${className}`}>
              <g className="rest">{STRANDS.map((d) => <path key={d} d={d} />)}</g>
              <g className="done" style={{ "--i": i } as CSSProperties}>{STRANDS.map((d) => <path key={d} d={d} />)}</g>
            </svg>
          ))}
        </div>
      ))}
    </div>
  );
}

/** La correa en reposo, para descansos y estados vacíos. */
export const RestingBraid = () => (
  <Braid groups={[{ id: "rest", done: Array<boolean>(9).fill(false) }]} className="h-32" />
);
