// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { CaretDown } from "@phosphor-icons/react/dist/ssr/CaretDown";
import { Question } from "@phosphor-icons/react/dist/ssr/Question";
import { loadKind, plateBreakdown, type LoadKind, type WeightUnit } from "@matias/engine";
import { es, formatNumber, interpolate, parseNumber } from "@matias/i18n";
import type { WorkoutExercise, WorkoutRow } from "@matias/local-db";
import { useState } from "react";
import { BarChoice } from "@/components/gym/bar-choice";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/choice";
import { CheckMark } from "@/components/ui/check-mark";
import { Sheet } from "@/components/ui/sheet";
import { barName } from "@/lib/bars";
import { Link } from "@/components/ui/link";
import { fromKg, loadColumn, loadValue } from "@/lib/load-text";
import { alertText, planText, rangeText, reasonOf, restText } from "@/lib/workout-text";

const t = es.today;
const UNITS = [{ value: "KG", label: es.app.units.KG }, { value: "LB", label: es.app.units.LB }] as const;

export type CardActions = {
  save: (row: WorkoutRow) => void;
  edit: (row: WorkoutRow) => void;
  skipWarmups: (skip: boolean) => void;
  chooseWork: () => void;
  acceptOffer: () => void;
  setUnit: (unit: WeightUnit) => void;
  setIncrement: (increment: number) => void;
  setBar: (bar: number) => void;
  logBodyWeight: () => void;
};

export const platesText = (exercise: Pick<WorkoutExercise, "profile">, weight: number): string | null => {
  if (exercise.profile?.equipment !== "BARBELL") return null;
  const plates = plateBreakdown(weight, exercise.profile);
  if (plates === null) return t.sheet.notLoadable;
  return plates.length === 0 ? t.sheet.emptyBar : interpolate(t.sheet.perSide, { plates: plates.map(formatNumber).join(" + ") });
};

/** Lo que sigue: primero las aproximaciones, luego las series. Quien ya empezó a trabajar no vuelve atrás. */
export const nextRow = ({ rows, warmups }: Pick<WorkoutExercise, "rows" | "warmups">): WorkoutRow | undefined =>
  (rows.some((r) => r.saved) ? undefined : warmups.find((w) => !w.saved)) ?? rows.find((r) => !r.saved);

/** Un ejercicio: encabezado, aproximaciones, series y como máximo un aviso (DESIGN.md §6.1). */
export function ExerciseCard({ exercise, busy, actions }: { exercise: WorkoutExercise; busy: boolean; actions: CardActions }) {
  const [showWhy, setShowWhy] = useState(false);
  const [showBars, setShowBars] = useState(false);
  const { config, unit, profile, plan } = exercise;
  const bar = profile?.equipment === "BARBELL" ? profile.barWeight : null;
  const reason = reasonOf(exercise);
  const active = exercise.asksWorkWeight ? undefined : nextRow(exercise);
  const kind = loadKind(config);
  const firstTime = exercise.reason === "FIRST_TIME" && kind === "NORMAL";
  const barText = bar === null ? "" : barName(bar, unit);

  return (
    <article className="flex flex-col gap-16" aria-label={exercise.name}>
      <header className="flex flex-col gap-8">
        <h2 className="text-title-1">{exercise.name}</h2>
        <div className="flex min-h-touch flex-wrap items-center gap-x-12 gap-y-4">
          <span className="text-text-muted">{planText(config)}</span>
          {reason && (
            <button type="button" onClick={() => setShowWhy(true)} aria-haspopup="dialog" className="inline-flex min-h-touch items-center gap-4 text-label text-accent">
              <span className="inline-flex items-center gap-4 rounded-card border border-accent px-8 py-4">{reason.chip}<Question size={16} aria-hidden /></span>
            </button>
          )}
          {bar !== null && (
            <button type="button" onClick={() => setShowBars(true)} aria-haspopup="dialog" className="-mx-8 inline-flex min-h-touch items-center gap-4 rounded-card px-8 text-label text-text-muted">
              {/^\d/.test(barText) ? interpolate(t.bar.button, { bar: barText }) : barText}<CaretDown size={14} aria-hidden />
            </button>
          )}
          <div className="ml-auto">
            <Segmented small label={interpolate(t.unitLabel, { name: exercise.name })} options={UNITS} value={unit} onChange={actions.setUnit} />
          </div>
        </div>
        {kind !== "NORMAL" && <LoadHelp kind={kind} unit={unit} bodyWeightKg={exercise.bodyWeightKg} onLogBodyWeight={actions.logBodyWeight} />}
        {exercise.elsewhere && (
          <p className="text-label text-text-muted">
            {interpolate(t.elsewhere, { gym: exercise.elsewhere.gymName ?? t.defaultGym, weight: formatNumber(exercise.elsewhere.weight) })}
          </p>
        )}
        {plan.note && (
          <p className="max-w-[65ch] text-label font-normal text-text-muted"><span className="font-medium text-text">{t.note}</span> {plan.note}</p>
        )}
        {firstTime && exercise.chosenWeight === null && <p className="max-w-[65ch] text-text-muted">{interpolate(t.firstTime[config.equipmentType === "BARBELL" ? "bar" : config.equipmentType === "CABLE" || config.equipmentType === "MACHINE" ? "stack" : "other"], { range: rangeText(config.repRange), unit: es.exercises.measures[config.measure].toLowerCase() })}</p>}
        {exercise.chosenWeight !== null && exercise.warmups.length > 0 && (
          <p className="flex flex-wrap items-center gap-x-8 text-label text-text-muted">
            {interpolate(t.work.chosen, { weight: formatNumber(exercise.chosenWeight), unit: es.app.units[unit] })}
            <Button variant="ghost" className="px-8!" onClick={actions.chooseWork}>{t.work.change}</Button>
          </p>
        )}
      </header>

      <SetTable exercise={exercise} active={active} busy={busy} actions={actions} />

      <CardNote exercise={exercise} busy={busy} actions={actions} />

      {showWhy && reason && (
        <Sheet title={t.why.title} onClose={() => setShowWhy(false)}><p className="max-w-[65ch] pb-8">{reason.why}</p></Sheet>
      )}
      {showBars && bar !== null && (
        <Sheet title={t.bar.title} onClose={() => setShowBars(false)}>
          <p className="max-w-[65ch] text-text-muted">{t.bar.help}</p>
          <BarChoice unit={unit} bars={exercise.bars} value={bar} onChange={(next) => { actions.setBar(next); setShowBars(false); }} />
          <Link href="/app/gym" className="inline-flex min-h-touch items-center self-start text-label text-accent">{t.bar.edit}</Link>
        </Sheet>
      )}
    </article>
  );
}

/** Qué se anota cuando el ejercicio mueve el cuerpo, siempre a la vista (REQ-BODYLOAD-2). */
function LoadHelp({ kind, unit, bodyWeightKg, onLogBodyWeight }: { kind: Exclude<LoadKind, "NORMAL">; unit: WeightUnit; bodyWeightKg: number | null; onLogBodyWeight: () => void }) {
  const h = t.load;
  if (kind === "BODY_PLUS_ADDED" && bodyWeightKg === null) {
    return (
      <p className="max-w-[65ch] text-label font-normal text-text-muted">
        {h.noBodyWeight} <button type="button" onClick={onLogBodyWeight} aria-haspopup="dialog" className="-my-12 py-12 text-accent underline underline-offset-4">{h.logBodyWeight}</button> {h.logBodyWeightWhy}
      </p>
    );
  }
  const weight = formatNumber(Math.round(fromKg(bodyWeightKg ?? 0, unit) * 10) / 10);
  return <p className="max-w-[65ch] text-label font-normal text-text-muted">{interpolate(h.help[kind], { weight, unit: es.app.units[unit] })}</p>;
}

function SetTable({ exercise, active, busy, actions }: { exercise: WorkoutExercise; active: WorkoutRow | undefined; busy: boolean; actions: CardActions }) {
  const { config, rows, warmups, unit } = exercise;
  const kind = loadKind(config);
  const shared = { unit, kind, busy, actions };
  // Con la primera serie de trabajo guardada, o con todas hechas, ya no hay nada que saltar.
  const skippable = rows.every((r) => !r.saved) && (exercise.warmupsSkipped || exercise.asksWorkWeight || warmups.some((r) => !r.saved));
  return (
    <table className="w-full table-fixed border-collapse overflow-hidden rounded-card bg-surface text-center outline outline-border">
      <caption className="sr-only">{exercise.name}</caption>
      <thead className="text-caption text-text-muted">
        <tr>
          <th scope="col" className="w-[40px] py-8 font-normal medium:w-[64px]"><span aria-hidden>#</span><span className="sr-only">{t.columns.set}</span></th>
          <th scope="col" className="py-8 font-normal">{t.columns.previous}</th>
          <th scope="col" className="py-8 font-normal">{loadColumn(kind, unit)}</th>
          <th scope="col" className="py-8 font-normal">{es.app.amount[config.measure]}</th>
          <th scope="col" className="w-[60px] py-8"><span className="sr-only">{t.columns.done}</span></th>
        </tr>
      </thead>
      {(warmups.length > 0 || exercise.asksWorkWeight || exercise.warmupsSkipped) && (
        <tbody>
          <Section title={exercise.warmupsSkipped && warmups.length === 0 ? t.warmup.skipped : t.warmup.title} action={skippable ? { label: exercise.warmupsSkipped ? t.warmup.restore : t.warmup.skip, busy, onClick: () => actions.skipWarmups(!exercise.warmupsSkipped) } : undefined} />
          {exercise.asksWorkWeight && <tr className="border-t border-border"><td colSpan={5} className="px-12 py-12 text-left text-label font-normal text-text-muted">{t.warmup.pending}</td></tr>}
          {warmups.map((row) => <SetRow key={row.setNumber} row={row} active={row === active} plates={row.weight === null ? null : platesText(exercise, row.weight)} {...shared} />)}
        </tbody>
      )}
      <tbody>
        {(warmups.length > 0 || exercise.asksWorkWeight || exercise.rest.work > 0) && <Section title={exercise.rest.work > 0 ? `${t.warmup.work} · ${interpolate(t.rest.plan, { time: restText(exercise.rest.work) })}` : t.warmup.work} />}
        {rows.map((row) => <SetRow key={`${row.setNumber}${row.side}`} row={row} active={row === active} record={row.saved !== null && (exercise.record?.setIds.includes(row.saved.id) ?? false)} {...shared} />)}
      </tbody>
    </table>
  );
}

const Section = ({ title, action }: { title: string; action?: { label: string; busy: boolean; onClick: () => void } | undefined }) => (
  <tr className="border-t border-border bg-surface-2">
    <th scope="rowgroup" colSpan={action ? 2 : 5} className="px-12 py-8 text-left text-label text-text-muted">{title}</th>
    {action && <td colSpan={3} className="text-right"><Button variant="ghost" className="px-12!" busy={action.busy} onClick={action.onClick}>{action.label}</Button></td>}
  </tr>
);

function SetRow({ row, unit, kind, active, record = false, plates, busy, actions }: { row: WorkoutRow; unit: WeightUnit; kind: LoadKind; active: boolean; record?: boolean; /** Discos de una aproximación: no tiene serie anterior con qué compararse. */ plates?: string | null; busy: boolean; actions: Pick<CardActions, "save" | "edit"> }) {
  const { saved, previous } = row;
  const text = row.isWarmup ? t.warmup : t;
  const n = row.side ? `${row.setNumber} ${es.app.sides[row.side]}` : String(row.setNumber);
  const weight = row.weight === null ? t.chooseWeight : loadValue(kind, row.weight);
  const amount = String(saved?.amount ?? row.goal);
  const cell = `flex min-h-touch w-full items-center justify-center rounded-field active:bg-surface-2 ${active ? "min-h-64 text-metric" : saved ? "" : "text-text-muted"}`;
  const isText = row.weight === null;
  // «Sin lastre» no cabe al tamaño de los números en un celular angosto.
  const inWords = !isText && row.weight === 0 && kind !== "NORMAL" && kind !== "ASSISTANCE";
  return (
    <tr aria-current={active ? "step" : undefined} className={`border-t border-border ${saved ? "set-saved" : ""}`}>
      <th scope="row" className={`font-normal ${active ? "text-text" : "text-text-muted"}`}>
        <span className="flex flex-col leading-tight">{row.isWarmup ? interpolate(t.warmup.short, { n }) : row.setNumber}{row.side && <span className="text-caption">{es.app.sides[row.side]}</span>}</span>
      </th>
      <td className="text-label font-normal text-text-muted">
        {row.isWarmup ? plates : previous ? `${loadValue(kind, previous.weight)}${previous.weight === 0 || previous.unit === unit ? "" : ` ${es.app.units[previous.unit]}`} × ${previous.amount}` : <span aria-label={t.noPrevious}>–</span>}
      </td>
      <td>
        <button type="button" className={`${cell} ${isText ? "text-label! text-accent" : inWords ? "text-label!" : ""}`} onClick={() => actions.edit(row)} aria-label={`${interpolate(text.editSet, { n })}: ${weight} ${isText || inWords ? "" : es.app.units[unit]}`}>
          <span key={weight} className={`value-roll ${record ? "record-mark" : ""}`}>{weight}</span>
        </button>
      </td>
      <td>
        <button type="button" className={cell} onClick={() => actions.edit(row)} aria-label={`${interpolate(text.editSet, { n })}: ${amount}`}>
          <span key={amount} className="value-roll">{amount}</span>
        </button>
      </td>
      <td>
        <button
          type="button" aria-label={interpolate(saved ? text.saved : text.markSet, { n })} aria-pressed={saved !== null} aria-disabled={busy || undefined}
          // Una serie guardada se abre para corregirla: un segundo toque nunca la borra.
          onClick={() => { if (!busy) (saved || row.weight === null ? actions.edit : actions.save)(row); }}
          className="mx-auto flex size-touch items-center justify-center"
        >
          <span className={`flex size-32 items-center justify-center rounded-full border ${saved ? "border-success bg-success text-surface" : active ? "border-accent text-accent" : "border-border text-text-muted"}`}>
            <CheckMark drawn={saved !== null} />
          </span>
        </button>
      </td>
    </tr>
  );
}

/** Un aviso como máximo. Los que piden una decisión llevan su botón; no tocarlo no cambia nada. */
function CardNote({ exercise, busy, actions }: { exercise: WorkoutExercise; busy: boolean; actions: CardActions }) {
  const [increment, setIncrement] = useState("");
  if (exercise.needsIncrement) {
    const value = parseNumber(increment);
    return (
      <form className="flex flex-col gap-8" onSubmit={(e) => { e.preventDefault(); if (value) actions.setIncrement(value); }}>
        <label htmlFor="increment">{t.increment.question}</label>
        <div className="flex gap-8">
          <input
            id="increment" inputMode="decimal" autoComplete="off" value={increment} onChange={(e) => setIncrement(e.target.value)}
            placeholder={interpolate(t.increment.label, { unit: es.app.units[exercise.unit] })} className="min-h-touch w-full min-w-0 rounded-field bg-surface-2 px-12 placeholder:text-text-muted"
          />
          <Button type="submit" variant="secondary" disabled={!value}>{es.app.save}</Button>
        </div>
      </form>
    );
  }
  const alert = exercise.alerts[0];
  if (!alert) return null;
  const offer = exercise.target.offer && "sets" in exercise.target.offer && !exercise.offerAccepted ? exercise.target.offer.sets[0]?.weight : null;
  const isOffer = offer != null && ["FAILED_JUMP", "WORSENING", "RESET_SUGGESTED"].includes(alert.code);
  const untouched = exercise.rows.every((r) => r.saved === null);
  return (
    <div role="status" className="flex flex-col items-start gap-8">
      <p className={`max-w-[65ch] ${alert.code === "STRENGTH_HELD" || alert.code.startsWith("READY") ? "text-success" : "text-warning"}`}>{alertText(exercise, alert)}</p>
      {isOffer && untouched && <Button variant="secondary" busy={busy} onClick={actions.acceptOffer}>{interpolate(exercise.config.loadDirection === "ASSISTED" ? t.offerAssistance : t.offer, { weight: formatNumber(offer) })}</Button>}
    </div>
  );
}
