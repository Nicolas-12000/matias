// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

// Sin base de datos: la portada usa estas mismas piezas y no debe descargar la app.
import { es, formatNumber } from "@matias/i18n";
import { useEffect, useRef, type ReactNode } from "react";
import type { Group } from "@/lib/exercise-data";
import type { Point } from "@/lib/progress-data";

const s = es.progress.strength;
const groups = es.exercises.groups;
const PARTS = Object.keys(groups) as Group[];

/** Siempre a la vista, en los tres niveles. En pantallas angostas la fila se desliza. */
export function PartFilter({ part, onPick }: { part: Group | null; onPick: (part: Group | null) => void }) {
  const row = useRef<HTMLDivElement>(null);
  // Solo se mueve la fila: `scrollIntoView` también movería la página.
  useEffect(() => {
    const chosen = row.current?.querySelector<HTMLElement>("[aria-pressed=true]");
    if (chosen) row.current!.scrollLeft = chosen.offsetLeft - (row.current!.clientWidth - chosen.offsetWidth) / 2;
  }, [part]);
  return (
    <div ref={row} role="group" aria-label={s.filter} className="part-filter relative flex gap-4 overflow-x-auto rounded-card bg-surface-2 p-4">
      {[null, ...PARTS].map((g) => (
        <button
          key={g} type="button" aria-pressed={g === part} onClick={() => onPick(g)}
          className={`min-h-touch flex-1 shrink-0 rounded-field px-12 text-label whitespace-nowrap transition-colors duration-[120ms] ${g === part ? "bg-surface text-text" : "text-text-muted hover:text-text"}`}
        >
          {g ? groups[g] : s.all}
        </button>
      ))}
    </div>
  );
}

export const Split = ({ list, children }: { list: ReactNode; children: ReactNode }) => (
  <div className="grid flex-1 gap-24 expanded:grid-cols-[minmax(0,1fr)_260px] large:grid-cols-[minmax(0,1fr)_340px]"><div className="flex min-w-0 flex-col gap-8">{children}</div>{list}</div>
);

/** `sets`: series acumuladas, lo que se dibuja mientras no haya cambio que comparar. */
export type Item = { id: string; name: string; detail?: string; points: Point[]; sets?: Point[]; onOpen: () => void };

/** Lo que hay dentro de lo que se está viendo, de mayor a menor cambio. Llena el alto de la gráfica; si no cabe, se desplaza. */
export function Inside({ items, current }: { items: Item[]; current?: string }) {
  const change = ({ points }: Item) => (points.length > 1 ? points.at(-1)!.value : null);
  const sorted = [...items].sort((a, b) => (change(b) ?? -Infinity) - (change(a) ?? -Infinity));
  return (
    <div className="relative">
      <div role="group" aria-label={s.inside} className="scroll-pane max-h-[288px] expanded:absolute expanded:inset-0 expanded:max-h-none">
        <ul className="flex min-h-full flex-col">
          {sorted.map((item) => {
            const value = change(item);
            return (
              <li key={item.id} className="flex max-h-[96px] flex-[1_0_auto] border-t border-border first:border-t-0">
                <button type="button" aria-current={item.id === current ? "true" : undefined} onClick={item.onOpen} className={`flex min-h-[56px] w-full items-center gap-12 rounded-field px-8 py-8 text-left ${item.id === current ? "bg-surface-2" : ""}`}>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span>{item.name}</span>
                    <span className="text-label font-normal text-text-muted">{value === null ? (item.detail ?? s.noTrend) : `${value > 0 ? "+" : ""}${formatNumber(value)}\u00a0%`}</span>
                  </span>
                  {value !== null ? <Spark points={item.points} /> : item.sets && <Spark points={item.sets} />}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

function Spark({ points }: { points: Point[] }) {
  const values = points.map((p) => p.value);
  const low = Math.min(...values);
  // Un cambio pequeño se ve pequeño: la escala nunca baja de 5 puntos.
  const spread = Math.max(5, Math.max(...values) - low);
  return <svg viewBox="0 0 64 24" preserveAspectRatio="none" aria-hidden className="h-24 w-64 shrink-0"><path className="spark" d={points.map((p, i) => `${i ? "L" : "M"}${(i / (points.length - 1)) * 64} ${22 - ((p.value - low) / spread) * 20}`).join("")} /></svg>;
}

