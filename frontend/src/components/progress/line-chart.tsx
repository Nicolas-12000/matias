// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { es, formatNumber } from "@matias/i18n";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { Band, Point } from "@/lib/progress-data";
import { formatDate } from "@/lib/workout-text";

const t = es.progress;
const TOP = 20;
const BOTTOM = 24;
const RIGHT = 12;
const DAY_MS = 86_400_000;
const MIN_SPAN_DAYS = 7;
const MIN_BAND_LABEL_PX = 72;
/** Más juntos, los puntos tapan la línea: queda solo el que se lee. */
const MIN_POINT_GAP_PX = 20;
const STEPS = [0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 25, 50, 100, 200, 500];
const dayNumber = (date: string) => Date.parse(date) / DAY_MS;

/** Marcas redondas: como máximo cuatro líneas de guía. */
function ticksOf(low: number, high: number): number[] {
  const step = STEPS.find((s) => (high - low) / s <= 3) ?? STEPS.at(-1)!;
  const first = Math.ceil(low / step);
  return Array.from({ length: Math.floor(high / step) - first + 1 }, (_, i) => Math.round((first + i) * step * 100) / 100);
}

/**
 * Línea en el tiempo. El valor exacto se lee arriba, no en un globo: así el dedo nunca lo tapa. Se recorre
 * deslizando, con el mouse o con las flechas; la tabla de abajo trae los mismos números.
 */
export function LineChart({ points, dots = [], goal = null, bands = [], unit, name, height = 200, table = true }: {
  points: Point[]; dots?: Point[]; goal?: number | null; bands?: Band[]; unit: string; name: string; height?: number; table?: boolean;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const clip = useId();
  const [width, setWidth] = useState(0);
  const [active, setActive] = useState<number | null>(null);
  const [asTable, setAsTable] = useState(false);
  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry!.contentRect.width)));
    observer.observe(el);
    return () => observer.disconnect();
  }, [asTable]);

  const values = [...points, ...dots].map((p) => p.value).concat(goal ?? []);
  const spread = Math.max(...values) - Math.min(...values) || Math.max(1, Math.abs(values[0] ?? 1) * 0.05);
  const low = Math.max(0, Math.min(...values) - spread * 0.15);
  const high = Math.max(...values) + spread * 0.15;
  const ticks = ticksOf(low, high);
  const left = 12 + 7 * Math.max(...ticks.map((v) => formatNumber(v).length), 1);
  const start = dayNumber(points[0]!.date);
  const span = Math.max(MIN_SPAN_DAYS, dayNumber(points.at(-1)!.date) - start);
  const x = (date: string) => left + ((dayNumber(date) - start) / span) * (width - left - RIGHT);
  const y = (value: number) => TOP + (1 - (value - low) / (high - low)) * (height - TOP - BOTTOM);

  const shown = points[active ?? points.length - 1] ?? points.at(-1)!;
  const pick = (e: PointerEvent) => {
    const at = e.clientX - e.currentTarget.getBoundingClientRect().left;
    let best = 0;
    points.forEach((p, i) => { if (Math.abs(x(p.date) - at) < Math.abs(x(points[best]!.date) - at)) best = i; });
    setActive(best);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const move = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!move) return;
    e.preventDefault();
    setActive((now) => Math.min(points.length - 1, Math.max(0, (now ?? points.length - 1) + move)));
  };
  const path = points.map((p, i) => `${i ? "L" : "M"}${x(p.date).toFixed(1)} ${y(p.value).toFixed(1)}`).join("");

  return (
    <figure className="flex flex-col gap-8">
      <p className="flex items-baseline gap-8">
        <span className="text-metric">{formatNumber(shown.value)}</span>
        <span className="text-label text-text-muted">{unit} · {formatDate(shown.date)}</span>
      </p>
      {asTable ? <DataTable points={points} unit={unit} name={name} height={height} /> : <div
        ref={frame} role="slider" tabIndex={0} aria-label={name} aria-valuemin={0} aria-valuemax={points.length - 1} aria-valuenow={active ?? points.length - 1}
        aria-valuetext={`${formatNumber(shown.value)} ${unit}, ${formatDate(shown.date, "long")}`}
        onPointerDown={pick} onPointerMove={pick} onPointerLeave={() => setActive(null)} onKeyDown={onKeyDown} onBlur={() => setActive(null)}
        className="w-full cursor-crosshair touch-pan-y rounded-field select-none" style={{ height }}
      >
        {width > 0 && (
          <svg width={width} height={height} aria-hidden className="chart block">
            <defs><clipPath id={clip}><rect x={left - 4} y={0} width={width - left - RIGHT + 8} height={height} /></clipPath></defs>
            {bands.map((b, i) => {
              const from = Math.max(left, x(b.from));
              const to = Math.min(width - RIGHT, x(b.to));
              if (to < left || from > width - RIGHT) return null;
              const size = Math.max(2, to - from);
              return (
                <g key={i}>
                  <rect x={from} y={TOP} width={size} height={height - TOP - BOTTOM} className={i % 2 ? "chart-band-alt" : "chart-band"} />
                  {size > MIN_BAND_LABEL_PX && <text x={from + 4} y={12}>{t.bands[b.kind]}</text>}
                </g>
              );
            })}
            {ticks.map((v) => <g key={v}><line x1={left} x2={width - RIGHT} y1={y(v)} y2={y(v)} className="chart-grid" /><text x={left - 8} y={y(v) + 4} textAnchor="end">{formatNumber(v)}</text></g>)}
            {goal !== null && <><line x1={left} x2={width - RIGHT} y1={y(goal)} y2={y(goal)} className="chart-goal" /><text x={left + 4} y={y(goal) - 6}>{t.body.goal.replace("{kg}", formatNumber(goal))}</text></>}
            <g clipPath={`url(#${clip})`}>{dots.map((p) => <circle key={p.date} cx={x(p.date)} cy={y(p.value)} r={3} className="chart-dot" />)}</g>
            {points.length > 2 && <path d={path} className="chart-line" />}
            {(width / points.length >= MIN_POINT_GAP_PX && dots.length === 0 ? points : [shown]).map((p) => <circle key={p.date} cx={x(p.date)} cy={y(p.value)} r={p === shown ? 5 : 4} className="chart-point" />)}
            {active !== null && <line x1={x(shown.date)} x2={x(shown.date)} y1={TOP} y2={height - BOTTOM} className="chart-guide" />}
            <text x={left} y={height - 4}>{formatDate(points[0]!.date)}</text>
            {points.length > 1 && x(points.at(-1)!.date) > left + 96 && <text x={x(points.at(-1)!.date)} y={height - 4} textAnchor="end">{formatDate(points.at(-1)!.date)}</text>}
          </svg>
        )}
      </div>}
      {table && <button type="button" onClick={() => setAsTable(!asTable)} className="inline-flex min-h-touch items-center self-start rounded-field text-label text-text-muted underline underline-offset-4">{asTable ? t.chart.back : t.chart.data}</button>}
    </figure>
  );
}

/** Ocupa el mismo lugar que la gráfica: ver los números nunca mueve el resto de la pantalla. */
function DataTable({ points, unit, name, height }: { points: Point[]; unit: string; name: string; height: number }) {
  return (
    <div tabIndex={0} role="region" aria-label={name} className="scroll-pane" style={{ height }}>
      <table className="w-full text-left text-label">
        <thead className="sticky top-0 bg-surface text-text-muted"><tr><th className="py-8 font-medium">{t.chart.date}</th><th className="py-8 text-right font-medium">{unit}</th></tr></thead>
        <tbody>
          {[...points].reverse().map((p) => <tr key={p.date} className="border-t border-border"><td className="py-8">{formatDate(p.date)}</td><td className="py-8 text-right">{formatNumber(p.value)}</td></tr>)}
        </tbody>
      </table>
    </div>
  );
}
