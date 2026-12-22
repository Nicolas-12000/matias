// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { es, interpolate } from "@matias/i18n";
import { useRef, type KeyboardEvent, type PointerEvent } from "react";
import type { Point } from "@/lib/progress-data";
import { daysBetween, moveWindow, type DateWindow } from "@/lib/use-chart-window";
import { formatDate } from "@/lib/workout-text";

const t = es.progress.chart;
const HEIGHT = 48;
/** Alcance del dedo en cada borde. */
const EDGE_PX = 20;
const WEEK = 7;

/**
 * Toda la historia en una franja y, encima, la ventana que muestra la gráfica: se acerca sin perder dónde
 * se está. Se arrastra el centro para recorrer y los bordes para acercar; con teclado, flechas y Mayús + flechas.
 */
export function HistoryStrip({ points, at, bounds, name, onChange }: { points: Point[]; at: DateWindow; bounds: DateWindow; name: string; onChange: (next: DateWindow) => void }) {
  const drag = useRef<{ x: number; at: DateWindow; part: "from" | "to" | "all" } | null>(null);
  const total = Math.max(1, daysBetween(bounds.from, bounds.to));
  const share = (date: string) => (daysBetween(bounds.from, date) / total) * 100;
  const values = points.map((p) => p.value);
  const low = Math.min(...values);
  const spread = Math.max(...values) - low || 1;
  const path = points.map((p, i) => `${i ? "L" : "M"}${share(p.date).toFixed(2)} ${(HEIGHT - 8 - ((p.value - low) / spread) * (HEIGHT - 16)).toFixed(1)}`).join("");
  const left = share(at.from);
  const right = share(at.to);

  const down = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - box.left;
    const [a, b] = [(left / 100) * box.width, (right / 100) * box.width];
    e.currentTarget.setPointerCapture(e.pointerId);
    const reach = Math.min(EDGE_PX, (b - a) / 3);
    if (Math.abs(x - a) <= reach || (x < a && a - x <= EDGE_PX)) { drag.current = { x: e.clientX, at, part: "from" }; return; }
    if (Math.abs(x - b) <= reach || (x > b && x - b <= EDGE_PX)) { drag.current = { x: e.clientX, at, part: "to" }; return; }
    let start = at;
    // Tocar fuera de la ventana la lleva ahí.
    if (x < a || x > b) {
      const shift = Math.round(((x - (a + b) / 2) / box.width) * total);
      start = moveWindow(at, { from: shift, to: shift }, bounds);
      onChange(start);
    }
    drag.current = { x: e.clientX, at: start, part: "all" };
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (!drag.current) return;
    const days = Math.round(((e.clientX - drag.current.x) / e.currentTarget.clientWidth) * total);
    const { part, at: from } = drag.current;
    onChange(moveWindow(from, part === "all" ? { from: days, to: days } : { [part]: days }, bounds));
  };
  const end = () => { drag.current = null; };
  const keys = (e: KeyboardEvent) => {
    const step = { ArrowLeft: -WEEK, ArrowRight: WEEK }[e.key];
    if (!step) return;
    e.preventDefault();
    onChange(moveWindow(at, e.shiftKey ? { from: step } : { from: step, to: step }, bounds));
  };
  const span = interpolate(t.from, { from: formatDate(at.from), to: formatDate(at.to) });
  return (
    <div className="flex flex-col gap-4">
      <div
        role="slider" tabIndex={0} aria-label={interpolate(t.window, { name })} aria-valuemin={0} aria-valuemax={total} aria-valuenow={daysBetween(bounds.from, at.to)} aria-valuetext={span} title={t.windowHint}
        onPointerDown={down} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onKeyDown={keys}
        className="relative cursor-grab touch-pan-y overflow-hidden rounded-field bg-surface-2 select-none active:cursor-grabbing" style={{ height: HEIGHT }}
      >
        <svg viewBox={`0 0 100 ${HEIGHT}`} preserveAspectRatio="none" aria-hidden className="absolute inset-0 size-full"><path d={path} className="strip-line" /></svg>
        <span aria-hidden className="absolute inset-y-0 left-0 bg-surface/70" style={{ width: `${left}%` }} />
        <span aria-hidden className="absolute inset-y-0 right-0 bg-surface/70" style={{ width: `${100 - right}%` }} />
        <span aria-hidden className="absolute inset-y-0 flex items-center justify-between rounded-field border border-text-muted px-4" style={{ left: `${left}%`, width: `${right - left}%` }}>
          <span className="h-16 w-4 rounded-full bg-text-muted" /><span className="h-16 w-4 rounded-full bg-text-muted" />
        </span>
      </div>
      <p className="flex justify-between gap-12 text-caption text-text-muted"><span>{span}</span></p>
    </div>
  );
}
