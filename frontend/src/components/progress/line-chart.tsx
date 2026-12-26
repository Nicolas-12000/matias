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
/** Dos fechas del eje, una junto a la otra, sin tocarse. */
const TWO_DATES_PX = 136;
const DAY_MS = 86_400_000;
const MIN_SPAN_DAYS = 7;
/** Un cambio de medio punto se ve pequeño: la escala de % nunca muestra menos de esto. */
const MIN_PERCENT_RANGE = 10;
const MAX_SUFFIX = 4;
/** En kg: con el peso quieto, una meta a menos de la mitad de esto sigue cabiendo. */
const MIN_GOAL_SPREAD = 4;
/** Con pocas series el eje sigue mostrando números enteros. */
const MIN_COUNT_RANGE = 4;
const MIN_BAND_LABEL_PX = 72;
/** Con más días que esto los puntos son una mancha: queda el promedio. */
const MAX_DOTS = 200;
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
export function LineChart({ points, dots = [], goal = null, projection = null, expected = [], bands = [], unit, name, height: least = 200, table = true, fill = false, fromZero = false }: {
  points: Point[]; dots?: Point[]; goal?: number | null; projection?: Point | null; expected?: Point[]; bands?: Band[]; unit: string; name: string; height?: number; table?: boolean;
  /** `height` pasa a ser el mínimo: la gráfica crece hasta llenar su panel. */
  fill?: boolean;
  /** Un conteo que se acumula: el eje parte de cero y lleva área. */
  fromZero?: boolean;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const clip = useId();
  const [{ width, height }, setSize] = useState({ width: 0, height: least });
  const [active, setActive] = useState<number | null>(null);
  const [asTable, setAsTable] = useState(false);
  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setSize({ width: Math.floor(entry!.contentRect.width), height: Math.floor(entry!.contentRect.height) }));
    observer.observe(el);
    return () => observer.disconnect();
  }, [asTable]);

  const values = [...points, ...dots, ...(projection ? [projection] : []), ...expected].map((p) => p.value);
  const percent = unit === "%";
  const spread = Math.max(...values) - Math.min(...values);
  const beyond = goal === null ? 0 : Math.max(goal - Math.max(...values), Math.min(...values) - goal, 0);
  // Una meta lejana aplanaría la línea: se escribe en el borde y la escala queda para los datos.
  const near = goal !== null && beyond <= Math.max(spread, MIN_GOAL_SPREAD) / 2;
  if (near) values.push(goal);
  const lowest = Math.min(...values);
  const most = Math.max(...values);
  const range = fromZero ? Math.max(MIN_COUNT_RANGE, most * 1.15) : Math.max((most - lowest) * 1.3, percent ? MIN_PERCENT_RANGE : Math.max(1, most * 0.05));
  const middle = (most + lowest) / 2;
  // Un cambio en % puede ser negativo; un peso nunca baja de cero.
  const low = fromZero ? 0 : percent ? middle - range / 2 : Math.max(0, middle - range / 2);
  const high = low + range;
  const ticks = ticksOf(low, high);
  // Los ejes dicen de qué son: «20 %», «80 kg». Una unidad larga ya se lee arriba.
  const [short = ""] = unit.split(",");
  const label = (v: number) => (short.length <= MAX_SUFFIX ? `${formatNumber(v)} ${short}` : formatNumber(v));
  const left = 12 + 7 * Math.max(...ticks.map((v) => label(v).length), 1);
  const start = dayNumber(points[0]!.date);
  // El eje llega hasta lo último que se dibuja: el dato, la proyección o lo esperado.
  const end = [projection, expected.at(-1)].reduce<Point>((far, p) => (p && p.date > far.date ? p : far), points.at(-1)!);
  const span = Math.max(MIN_SPAN_DAYS, dayNumber(end.date) - start);
  const x = (date: string) => left + ((dayNumber(date) - start) / span) * (width - left - RIGHT);
  const y = (value: number) => TOP + (1 - (value - low) / (high - low)) * (height - TOP - BOTTOM);

  // Se recorre todo lo dibujado, también lo esperado que aún no ha pasado.
  const dates = [...new Set([...points, ...expected].map((p) => p.date))].sort((a, b) => a.localeCompare(b));
  const latest = dates.indexOf(points.at(-1)!.date);
  const at = Math.min(active ?? latest, dates.length - 1);
  const date = dates[at]!;
  const actual = points.find((p) => p.date === date);
  const hoped = expected.find((p) => p.date === date);
  const value = actual?.value ?? hoped!.value;
  const caption = actual ? unit : t.chart.expectedUnit.replace("{unit}", short);
  const beside = actual && hoped ? ` · ${t.chart.expectedAt.replace("{kg}", formatNumber(hoped.value))}` : "";
  const pick = (e: PointerEvent) => {
    const offset = e.clientX - e.currentTarget.getBoundingClientRect().left;
    let best = 0;
    dates.forEach((d, i) => { if (Math.abs(x(d) - offset) < Math.abs(x(dates[best]!) - offset)) best = i; });
    setActive(best);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const move = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!move) return;
    e.preventDefault();
    setActive((now) => Math.min(dates.length - 1, Math.max(0, (now ?? latest) + move)));
  };
  const path = points.map((p, i) => `${i ? "L" : "M"}${x(p.date).toFixed(1)} ${y(p.value).toFixed(1)}`).join("");

  return (
    <figure className={`flex flex-col gap-8 ${fill ? "flex-1" : ""}`}>
      <p className="flex items-baseline gap-8">
        <span className="text-metric">{formatNumber(value)}</span>
        <span className="text-label text-text-muted">{caption} · {formatDate(date)}{beside}</span>
      </p>
      {asTable ? <DataTable points={points} expected={expected} unit={unit} name={name} height={height} /> : <div
        ref={frame} role="slider" tabIndex={0} aria-label={name} aria-valuemin={0} aria-valuemax={dates.length - 1} aria-valuenow={at}
        aria-valuetext={`${formatNumber(value)} ${caption}, ${formatDate(date, "long")}${beside}`}
        onPointerDown={pick} onPointerMove={pick} onPointerLeave={() => setActive(null)} onKeyDown={onKeyDown} onBlur={() => setActive(null)}
        className={`relative w-full cursor-crosshair touch-pan-y rounded-field select-none ${fill ? "flex-1" : ""}`} style={fill ? { minHeight: least } : { height: least }}
      >
        {width > 0 && (
          <svg width={width} height={height} aria-hidden className="chart absolute inset-0">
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
            {ticks.map((v) => <g key={v}><line x1={left} x2={width - RIGHT} y1={y(v)} y2={y(v)} className="chart-grid" /><text x={left - 8} y={y(v) + 4} textAnchor="end">{label(v)}</text></g>)}
            {near && <><line x1={left} x2={width - RIGHT} y1={y(goal)} y2={y(goal)} className="chart-goal" /><text x={left + 4} y={y(goal) - 6}>{t.body.goal.replace("{kg}", formatNumber(goal))}</text></>}
            {goal !== null && !near && <text x={left + 4} y={goal > most ? TOP + 12 : height - BOTTOM - 8}>{t.body.goal.replace("{kg}", formatNumber(goal))} {goal > most ? "↑" : "↓"}</text>}
            <g clipPath={`url(#${clip})`}>{dots.length <= MAX_DOTS && dots.map((p) => <circle key={p.date} cx={x(p.date)} cy={y(p.value)} r={3} className="chart-dot" />)}</g>
            {/* El área solo desde el cero: bajo un eje que no parte de cero exageraría el cambio. */}
            {(percent || fromZero) && points.length > 1 && <path d={`${path}L${x(points.at(-1)!.date).toFixed(1)} ${y(0).toFixed(1)}L${x(points[0]!.date).toFixed(1)} ${y(0).toFixed(1)}Z`} className="chart-area" />}
            {expected.length > 1 && <path d={expected.map((p, i) => `${i ? "L" : "M"}${x(p.date).toFixed(1)} ${y(p.value).toFixed(1)}`).join("")} clipPath={`url(#${clip})`} className="chart-expected" />}
            {points.length > 1 && <path d={path} className="chart-line" />}
            {projection && <line x1={x(points.at(-1)!.date)} y1={y(points.at(-1)!.value)} x2={x(projection.date)} y2={y(projection.value)} className="chart-projection" />}
            <circle cx={x(date)} cy={y(value)} r={5} className="chart-point" />
            {/* De dónde partió y a dónde llegó, sobre la propia línea. Un cambio en % y un conteo siempre parten de 0. */}
            {points.length > 1 && dots.length === 0 && [points[0]!, points.at(-1)!].map((p, i) => (!i && (percent || fromZero) ? null : <text key={i} x={x(p.date)} y={y(p.value) - 12} textAnchor={i ? "end" : "start"} className="chart-value">{label(p.value)}</text>))}
            {active !== null && <line x1={x(date)} x2={x(date)} y1={TOP} y2={height - BOTTOM} className="chart-guide" />}
            <text x={left} y={height - 4}>{formatDate(points[0]!.date)}</text>
            {end.date !== points[0]!.date && x(end.date) > left + TWO_DATES_PX && <text x={x(end.date)} y={height - 4} textAnchor="end">{formatDate(end.date)}</text>}
          </svg>
        )}
      </div>}
      {expected.length > 1 && !asTable && (
        <p aria-hidden className="flex flex-wrap gap-x-16 text-label font-normal text-text-muted">
          <span className="inline-flex items-center gap-8"><span className="h-[2px] w-16 bg-data" />{t.body.yours}</span>
          <span className="inline-flex items-center gap-8"><span className="h-[2px] w-16 bg-text-muted" />{t.body.expected}</span>
        </p>
      )}
      {table && <button type="button" onClick={() => setAsTable(!asTable)} className="inline-flex min-h-touch items-center self-start rounded-field text-label text-text-muted underline underline-offset-4">{asTable ? t.chart.back : t.chart.data}</button>}
    </figure>
  );
}

/** Ocupa el mismo lugar que la gráfica: ver los números nunca mueve el resto de la pantalla. */
function DataTable({ points, expected, unit, name, height }: { points: Point[]; expected: Point[]; unit: string; name: string; height: number }) {
  const actual = new Map(points.map((p) => [p.date, p.value]));
  const hoped = new Map(expected.map((p) => [p.date, p.value]));
  const dates = [...new Set([...actual.keys(), ...hoped.keys()])].sort((a, b) => a.localeCompare(b)).reverse();
  const cell = (value: number | undefined) => (value === undefined ? "–" : formatNumber(value));
  return (
    <div tabIndex={0} role="region" aria-label={name} className="scroll-pane" style={{ height }}>
      <table className="w-full text-left text-label">
        <thead className="sticky top-0 bg-surface text-text-muted"><tr><th className="py-8 font-medium">{t.chart.date}</th><th className="py-8 text-right font-medium">{unit}</th>{hoped.size > 0 && <th className="py-8 text-right font-medium">{t.body.expected}</th>}</tr></thead>
        <tbody>
          {dates.map((date) => <tr key={date} className="border-t border-border"><td className="py-8">{formatDate(date)}</td><td className="py-8 text-right">{cell(actual.get(date))}</td>{hoped.size > 0 && <td className="py-8 text-right">{cell(hoped.get(date))}</td>}</tr>)}
        </tbody>
      </table>
    </div>
  );
}
