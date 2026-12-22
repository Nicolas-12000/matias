// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { es, formatNumber, interpolate } from "@matias/i18n";
import { useEffect, useRef, type ReactNode } from "react";
import { Segmented } from "@/components/ui/choice";
import { Bars, type Bar } from "@/components/ui/muscle-bars";
import { Panel } from "@/components/ui/panel";
import { useLive } from "@/lib/db";
import { GROUP_NAMES, GROUPS, type Group } from "@/lib/exercise-data";
import { generalTrend, loadStrength, RANGES, type OverviewRow, type Point, type Range } from "@/lib/progress-data";
import { useChartWindow } from "@/lib/use-chart-window";
import { useViewState } from "@/lib/use-view-state";
import { formatDate, shiftDate, weekStart } from "@/lib/workout-text";
import { HistoryStrip } from "./history-strip";
import { LineChart } from "./line-chart";
import { changeTitle, strengthTitle } from "./strength-title";

const s = es.progress.strength;
const groups = es.exercises.groups;
const STRENGTH_VIEWS = [{ value: "absolute", label: s.absolute }, { value: "relative", label: s.relativeShort }] as const;
const HEIGHT = 320;
const span = "expanded:col-span-12";
const sum = (days: Point[]) => days.reduce((total, d) => total + d.value, 0);
const setsOf = (rows: OverviewRow[]) => sum(rows.flatMap((r) => r.days));

/** Fuerza de lo general a lo específico: todo el cuerpo, una parte y un ejercicio (REQ-PROGRESS-1). */
export function StrengthPanel({ rows, range, today }: { rows: OverviewRow[]; range: Range; today: string }) {
  const [storedPart, setPart] = useViewState("part");
  const [exerciseId, setExercise] = useViewState("exercise");
  const exercise = rows.find((r) => r.id === exerciseId);
  // El ejercicio manda: un enlace directo a él también dice en qué parte está.
  const part = exercise?.group ?? GROUP_NAMES.find((g) => g === storedPart) ?? null;
  const open = (next: Group | null, id?: string) => { setPart(next); setExercise(id ?? null); };

  const shown = part ? rows.filter((r) => r.group === part) : rows;
  const points = generalTrend(shown);
  // Sin parte elegida y con historia, la lista compara partes; si no, trae los ejercicios.
  const items: Item[] = part || points.length === 0
    ? shown.map((r) => ({ id: r.id, name: r.name, detail: markOf(r), points: generalTrend([r]), onOpen: () => open(r.group, r.id) }))
    : GROUP_NAMES.flatMap((g) => {
        const own = rows.filter((r) => r.group === g);
        return own.length > 0 ? [{ id: g, name: groups[g], points: generalTrend(own), onOpen: () => open(g) }] : [];
      });
  const filter = <PartFilter part={part} onPick={(g) => open(g)} />;
  const list = <Inside items={items} current={exercise?.id} />;
  if (exercise) return <ExerciseStrength key={exercise.id} id={exercise.id} days={exercise.days} range={range} today={today} filter={filter} list={list} />;

  const name = part ? groups[part] : s.subject;
  if (shown.length === 0) return <Panel about={s.title} title={name} className={span}>{filter}<p className="text-text-muted">{s.noneInPart}</p></Panel>;
  // Sin nada repetido no hay línea: se ve en qué se trabajó y de dónde parte cada ejercicio.
  if (points.length === 0) {
    const start = startBars(shown, part, open);
    return (
      <Panel about={s.title} title={part ? interpolate(s.startOf, { name }) : s.start} className={span}>
        {filter}
        <Split list={list}><SetBars {...start} total={setsOf(shown)} /><p className="text-label font-normal text-text-muted">{s.startHow}</p></Split>
      </Panel>
    );
  }
  return (
    <Panel about={s.title} title={changeTitle(name, points.at(-1)!.value, points)} className={span}>
      {filter}
      <Split list={list}>
        <p className="text-label text-text-muted">{s.change}</p>
        <LineChart key={part} fill points={points} unit="%" name={`${s.change}, ${name}`} height={HEIGHT} />
        <p className="max-w-[65ch] text-label font-normal text-text-muted">{s.changeHow}</p>
      </Split>
    </Panel>
  );
}

/** Siempre a la vista, en los tres niveles. En pantallas angostas la fila se desliza. */
function PartFilter({ part, onPick }: { part: Group | null; onPick: (part: Group | null) => void }) {
  const row = useRef<HTMLDivElement>(null);
  // Solo se mueve la fila: `scrollIntoView` también movería la página.
  useEffect(() => {
    const chosen = row.current?.querySelector<HTMLElement>("[aria-pressed=true]");
    if (chosen) row.current!.scrollLeft = chosen.offsetLeft - (row.current!.clientWidth - chosen.offsetWidth) / 2;
  }, [part]);
  return (
    <div ref={row} role="group" aria-label={s.filter} className="part-filter relative flex gap-4 overflow-x-auto rounded-card bg-surface-2 p-4">
      {[null, ...GROUP_NAMES].map((g) => (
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

const Split = ({ list, children }: { list: ReactNode; children: ReactNode }) => (
  <div className="grid flex-1 gap-24 expanded:grid-cols-[minmax(0,1fr)_260px] large:grid-cols-[minmax(0,1fr)_340px]"><div className="flex min-w-0 flex-col gap-8">{children}</div>{list}</div>
);

type SetRows = { name: string; rows: Bar[] };

/** De lo que se esté viendo, un nivel más adentro: partes, músculos o ejercicios. */
function startBars(shown: OverviewRow[], part: Group | null, open: (part: Group | null, id?: string) => void): SetRows {
  const sorted = (rows: Bar[]) => rows.sort((a, b) => b.value - a.value);
  if (!part) return { name: s.setsBy, rows: sorted(GROUP_NAMES.map((g) => ({ id: g, label: groups[g], value: setsOf(shown.filter((r) => r.group === g)), onOpen: () => open(g) }))) };
  if (GROUPS[part].length > 1) return { name: s.setsByMuscle, rows: sorted(GROUPS[part].map((m) => ({ id: m, label: es.routines.muscles[m], value: setsOf(shown.filter((r) => r.muscle === m)) }))) };
  return { name: s.setsByExercise, rows: sorted(shown.map((r) => ({ id: r.id, label: r.name, value: sum(r.days), onOpen: () => open(part, r.id) }))) };
}

/** Las series de la última semana entrenada, día por día. */
function weekBars(days: Point[]): SetRows {
  const monday = weekStart(days.reduce((last, d) => (d.date > last ? d.date : last), ""));
  return {
    name: interpolate(s.setsPerDay, { date: formatDate(monday) }),
    rows: es.app.days.map((label, i) => ({ id: label, label, value: sum(days.filter((d) => d.date === shiftDate(monday, i))) })),
  };
}

const SetBars = ({ name, rows, total }: SetRows & { total?: number }) => (
  <>
    <p className="text-label text-text-muted">{name}</p>
    {total !== undefined && <p className="text-metric">{formatNumber(total)} <span className="text-label font-normal text-text-muted">{s.sets}</span></p>}
    <Bars fill rows={rows} unit={s.sets} />
  </>
);

/** La marca más reciente, para lo que todavía no tiene con qué compararse. */
const markOf = ({ unit, points }: OverviewRow): string => {
  const last = points.at(-1);
  if (!last) return s.noMark;
  return `${unit === "KG" ? `${s.absolute} ` : ""}${formatNumber(last.value)} ${s.units[unit]}`;
};

type Item = { id: string; name: string; detail?: string; points: Point[]; onOpen: () => void };

/** Lo que hay dentro de lo que se está viendo, de mayor a menor cambio. Llena el alto de la gráfica; si no cabe, se desplaza. */
function Inside({ items, current }: { items: Item[]; current?: string }) {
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
                  {value !== null && <Spark points={item.points} />}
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

function ExerciseStrength({ id, days, range, today, filter, list }: { id: string; days: Point[]; range: Range; today: string; filter: ReactNode; list: ReactNode }) {
  const [stored, setView] = useViewState("strength");
  const strength = useLive((db) => loadStrength(db, { today, range: "all", exerciseId: id }), [today, id]);
  const all = strength?.points ?? [];
  const view = useChartWindow(all, RANGES[range], today);
  if (!strength?.exercise) return <Panel about={s.title} title={s.title} className={span}>{filter}<Split list={list}><div style={{ height: HEIGHT }} /></Split></Panel>;
  const { exercise } = strength;
  const canCompare = strength.relative.length >= 3;
  const relative = canCompare && stored === "relative";
  const what = relative ? s.relative : s.marks[exercise.unit];
  const unit = relative ? s.times : s.units[exercise.unit];
  const series = relative ? strength.relative : all;
  const points = view.inside(series);
  return (
    <Panel
      about={s.title} title={strengthTitle({ exercise, points: view.inside(all) })} className={span}
      action={canCompare && <div className="w-[200px]"><Segmented small label={s.view} options={STRENGTH_VIEWS} value={relative ? "relative" : "absolute"} onChange={setView} /></div>}
    >
      {filter}
      <Split list={list}>
        <p className="text-label text-text-muted">{what}</p>
        {points.length === 0 && <p className="text-text-muted" style={{ minHeight: HEIGHT }}>{strength.needsBodyWeight ? s.needsBodyWeight : s.noneInRange}</p>}
        {/* Con un solo día no hay línea: el número, y las series de esa semana. */}
        {points.length === 1 && (
          <>
            <p className="pb-16 text-metric">{formatNumber(points[0]!.value)} <span className="text-label font-normal text-text-muted">{unit} · {formatDate(points[0]!.date)}</span></p>
            <SetBars {...weekBars(days)} />
          </>
        )}
        {points.length > 1 && <LineChart fill key={String(relative)} points={points} bands={strength.bands} unit={unit} name={`${what}, ${exercise.name}`} height={HEIGHT} />}
        {series.length > 2 && <HistoryStrip points={series} at={view.at} bounds={view.bounds} name={exercise.name} onChange={view.set} />}
        {points.length < 3 ? points.length > 0 && <p className="text-label font-normal text-text-muted">{s.needsMore}</p> : exercise.unit === "KG" && <p className="max-w-[65ch] text-label font-normal text-text-muted">{relative ? s.relativeHow : s.how}</p>}
      </Split>
    </Panel>
  );
}
