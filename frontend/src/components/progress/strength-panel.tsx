// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { es, formatNumber, interpolate } from "@matias/i18n";
import type { ReactNode } from "react";
import { Segmented } from "@/components/ui/choice";
import { Panel } from "@/components/ui/panel";
import { useLive } from "@/lib/db";
import { GROUP_NAMES, type Group } from "@/lib/exercise-data";
import { generalTrend, loadStrength, setsSoFar, type OverviewRow, type Point, type Range } from "@/lib/progress-data";
import { useViewState } from "@/lib/use-view-state";
import { LineChart } from "./line-chart";
import { Inside, PartFilter, Split, type Item } from "./strength-parts";
import { changeTitle, strengthTitle } from "./strength-title";

const s = es.progress.strength;
const groups = es.exercises.groups;
const STRENGTH_VIEWS = [{ value: "absolute", label: s.absolute }, { value: "relative", label: s.relativeShort }] as const;
const HEIGHT = 320;
const span = "expanded:col-span-12";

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
  const soFar = (own: OverviewRow[]) => { const sets = setsSoFar(own, today); return { sets, detail: setsText(sets.at(-1)!.value) }; };
  // Sin parte elegida la lista compara partes; dentro de una, trae sus ejercicios.
  const items: Item[] = part
    ? shown.map((r) => { const { sets, detail } = soFar([r]); return { id: r.id, name: r.name, sets, detail: `${detail} · ${markOf(r)}`, points: generalTrend([r]), onOpen: () => open(r.group, r.id) }; })
    : GROUP_NAMES.flatMap((g) => {
        const own = rows.filter((r) => r.group === g);
        return own.length > 0 ? [{ id: g, name: groups[g], points: generalTrend(own), ...soFar(own), onOpen: () => open(g) }] : [];
      });
  const filter = <PartFilter part={part} onPick={(g) => open(g)} />;
  const list = <Inside items={items} current={exercise?.id} />;
  if (exercise) return <ExerciseStrength key={exercise.id} id={exercise.id} days={exercise.days} range={range} today={today} filter={filter} list={list} />;

  const name = part ? groups[part] : s.subject;
  if (shown.length === 0) return <Panel about={s.title} title={name} className={span}>{filter}<p className="text-text-muted">{s.noneInPart}</p></Panel>;
  // Sin nada repetido no hay cambio de fuerza: la misma gráfica cuenta las series que ya van.
  if (points.length === 0) {
    const sets = setsSoFar(shown, today);
    const n = setsText(sets.at(-1)!.value);
    return (
      <Panel about={s.title} title={part ? interpolate(s.soFarOf, { name, n }) : interpolate(s.soFar, { n })} className={span}>
        {filter}
        <Split list={list}><SetsChart key={part} sets={sets} name={name} /><p className="text-label font-normal text-text-muted">{s.startHow}</p></Split>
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

/** Mientras no haya fuerza que comparar: la misma gráfica, con las series que se van sumando. */
const SetsChart = ({ sets, name }: { sets: Point[]; name: string }) => (
  <>
    <p className="text-label text-text-muted">{s.setsSoFar}</p>
    <LineChart fill fromZero points={sets} unit={s.sets} name={`${s.setsSoFar}, ${name}`} height={HEIGHT} />
  </>
);
const setsText = (n: number) => (n === 1 ? s.oneSet : interpolate(s.nSets, { n: formatNumber(n) }));

/** La marca más reciente, para lo que todavía no tiene con qué compararse. */
const markOf = ({ unit, points }: OverviewRow): string => {
  const last = points.at(-1);
  if (!last) return s.noMark;
  return `${unit === "KG" ? `${s.absolute} ` : ""}${formatNumber(last.value)} ${s.units[unit]}`;
};

function ExerciseStrength({ id, days, range, today, filter, list }: { id: string; days: Point[]; range: Range; today: string; filter: ReactNode; list: ReactNode }) {
  const [stored, setView] = useViewState("strength");
  const strength = useLive((db) => loadStrength(db, { today, range, exerciseId: id }), [today, id, range]);
  const all = strength?.points ?? [];
  if (!strength?.exercise) return <Panel about={s.title} title={s.title} className={span}>{filter}<Split list={list}><div style={{ height: HEIGHT }} /></Split></Panel>;
  const { exercise } = strength;
  const canCompare = strength.relative.length >= 3;
  const relative = canCompare && stored === "relative";
  const what = relative ? s.relative : s.marks[exercise.unit];
  const unit = relative ? s.times : s.units[exercise.unit];
  const series = relative ? strength.relative : all;
  const points = series;
  return (
    <Panel
      about={s.title} title={all.length === 1 ? `${exercise.name}: ${formatNumber(all[0]!.value)} ${s.units[exercise.unit]}` : strengthTitle({ exercise, points: all })} className={span}
      action={canCompare && <div className="w-[200px]"><Segmented small label={s.view} options={STRENGTH_VIEWS} value={relative ? "relative" : "absolute"} onChange={setView} /></div>}
    >
      {filter}
      <Split list={list}>
        {points.length !== 1 && <p className="text-label text-text-muted">{what}</p>}
        {points.length === 0 && <p className="text-text-muted" style={{ minHeight: HEIGHT }}>{strength.needsBodyWeight ? s.needsBodyWeight : s.noneInRange}</p>}
        {points.length === 1 && <SetsChart sets={setsSoFar([{ days }], today)} name={exercise.name} />}
        {points.length > 1 && <LineChart fill key={String(relative)} points={points} bands={strength.bands} unit={unit} name={`${what}, ${exercise.name}`} height={HEIGHT} />}
        {points.length < 3 ? points.length > 0 && <p className="text-label font-normal text-text-muted">{s.needsMore}</p> : exercise.unit === "KG" && <p className="max-w-[65ch] text-label font-normal text-text-muted">{relative ? s.relativeHow : s.how}</p>}
      </Split>
    </Panel>
  );
}
