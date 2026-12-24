// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { CaretDown } from "@phosphor-icons/react/dist/ssr/CaretDown";
import { Question } from "@phosphor-icons/react/dist/ssr/Question";
import { plateBreakdown, type WeightUnit } from "@matias/engine";
import { alertMessage, es, formatNumber, interpolate, parseNumber } from "@matias/i18n";
import type { WorkoutExercise, WorkoutRow } from "@matias/local-db";
import { useState } from "react";
import { BarChoice } from "@/components/gym/bar-choice";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/choice";
import { CheckMark } from "@/components/ui/check-mark";
import { Sheet } from "@/components/ui/sheet";
import { barName } from "@/lib/bars";
import { Link } from "@/components/ui/link";
import { planText, reasonOf } from "@/lib/workout-text";

const t = es.today;
const UNITS = [{ value: "KG", label: es.app.units.KG }, { value: "LB", label: es.app.units.LB }] as const;

export type Warmup = WorkoutExercise["warmups"][number];
export type CardActions = {
  save: (row: WorkoutRow) => void;
  edit: (row: WorkoutRow) => void;
  toggleWarmup: (warmup: Warmup) => void;
  skipWarmups: () => void;
  restoreWarmups: () => void;
  acceptOffer: () => void;
  setUnit: (unit: WeightUnit) => void;
  setIncrement: (increment: number) => void;
  setBar: (bar: number) => void;
};

export const platesText = (exercise: Pick<WorkoutExercise, "profile">, weight: number): string | null => {
  if (exercise.profile?.equipment !== "BARBELL") return null;
  const plates = plateBreakdown(weight, exercise.profile);
  if (plates === null) return t.sheet.notLoadable;
  return plates.length === 0 ? t.sheet.emptyBar : interpolate(t.sheet.perSide, { plates: plates.map(formatNumber).join(" + ") });
};

/** Un ejercicio: encabezado, aproximaciones, series y como máximo un aviso (DESIGN.md §6.1). */
export function ExerciseCard({ exercise, busy, actions }: { exercise: WorkoutExercise; busy: boolean; actions: CardActions }) {
  const [showWhy, setShowWhy] = useState(false);
  const [showBars, setShowBars] = useState(false);
  const { config, rows, unit, profile } = exercise;
  const bar = profile?.equipment === "BARBELL" ? profile.barWeight : null;
  const reason = reasonOf(exercise);
  const active = rows.find((r) => r.saved === null);
  const started = rows.some((r) => r.saved !== null);
  const firstTime = exercise.reason === "FIRST_TIME";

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
              {interpolate(t.bar.button, { bar: barName(bar, unit) })}<CaretDown size={14} aria-hidden />
            </button>
          )}
          <div className="ml-auto">
            <Segmented small label={interpolate(t.unitLabel, { name: exercise.name })} options={UNITS} value={unit} onChange={actions.setUnit} />
          </div>
        </div>
        {exercise.elsewhere && (
          <p className="text-label text-text-muted">
            {interpolate(t.elsewhere, { gym: exercise.elsewhere.gymName ?? t.defaultGym, weight: formatNumber(exercise.elsewhere.weight) })}
          </p>
        )}
        {exercise.note && (
          <p className="max-w-[65ch] text-label font-normal text-text-muted"><span className="font-medium text-text">{t.note}:</span> {exercise.note}</p>
        )}
        {firstTime && <p className="max-w-[65ch] text-text-muted">{config.equipmentType === "BARBELL" ? t.firstTimeBar : t.firstTimeGuide}</p>}
      </header>

      {/* Con la primera serie hecha se pliegan, no se van: se pueden revisar y corregir. */}
      {exercise.warmups.length > 0 && <Warmups key={String(started)} started={started} exercise={exercise} busy={busy} actions={actions} />}
      {config.warmupEnabled && config.warmupSets !== 0 && rows[0]?.weight === null && config.measure === "REPS" && config.loadDirection === "ADDED" && config.equipmentType !== "BODYWEIGHT" && (
        <p className="max-w-[65ch] text-label font-normal text-text-muted">{t.warmup.needWeight}</p>
      )}
      {exercise.warmupsSkipped && (
        <p className="flex flex-wrap items-center gap-x-8 text-label text-text-muted">
          {t.warmup.skipped}
          <Button variant="ghost" className="px-8!" onClick={actions.restoreWarmups}>{t.warmup.restore}</Button>
        </p>
      )}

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

function SetTable({ exercise, active, busy, actions }: { exercise: WorkoutExercise; active: WorkoutRow | undefined; busy: boolean; actions: CardActions }) {
  const { config, rows, unit } = exercise;
  return (
    <table className="w-full table-fixed border-collapse overflow-hidden rounded-card bg-surface text-center outline outline-border">
      <caption className="sr-only">{exercise.name}</caption>
      <thead className="text-caption text-text-muted">
        <tr>
          <th scope="col" className="w-[40px] py-8 font-normal medium:w-[64px]"><span aria-hidden>#</span><span className="sr-only">{t.columns.set}</span></th>
          <th scope="col" className="py-8 font-normal">{t.columns.previous}</th>
          <th scope="col" className="py-8 font-normal">{es.app.units[unit]}</th>
          <th scope="col" className="py-8 font-normal">{es.app.amount[config.measure]}</th>
          <th scope="col" className="w-[60px] py-8"><span className="sr-only">{t.columns.done}</span></th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => <SetRow key={`${row.setNumber}${row.side}`} row={row} unit={unit} active={row === active} record={row.saved !== null && (exercise.record?.setIds.includes(row.saved.id) ?? false)} busy={busy} actions={actions} />)}
      </tbody>
    </table>
  );
}

export function SetRow({ row, unit, active, record = false, busy, actions }: { row: WorkoutRow; unit: WeightUnit; active: boolean; record?: boolean; busy: boolean; actions: Pick<CardActions, "save" | "edit"> }) {
  const { saved, previous } = row;
  const n = row.side ? `${row.setNumber} ${es.app.sides[row.side]}` : String(row.setNumber);
  const weight = row.weight === null ? t.chooseWeight : formatNumber(row.weight);
  const amount = String(saved?.amount ?? row.goal);
  const cell = `flex min-h-touch w-full items-center justify-center rounded-field active:bg-surface-2 ${active ? "min-h-64 text-metric" : saved ? "" : "text-text-muted"}`;
  const isText = row.weight === null;
  return (
    <tr aria-current={active ? "step" : undefined} className={`border-t border-border ${saved ? "set-saved" : ""}`}>
      <th scope="row" className={`font-normal ${active ? "text-text" : "text-text-muted"}`}>
        <span className="flex flex-col leading-tight">{row.setNumber}{row.side && <span className="text-caption">{es.app.sides[row.side]}</span>}</span>
      </th>
      <td className="text-label font-normal text-text-muted">
        {previous ? `${formatNumber(previous.weight)}${previous.unit === unit ? "" : ` ${es.app.units[previous.unit]}`} × ${previous.amount}` : <span aria-label={t.noPrevious}>–</span>}
      </td>
      <td>
        <button type="button" className={`${cell} ${isText ? "text-label! text-accent" : ""}`} onClick={() => actions.edit(row)} aria-label={`${interpolate(t.editSet, { n })}: ${weight} ${isText ? "" : es.app.units[unit]}`}>
          <span key={weight} className={`value-roll ${record ? "record-mark" : ""}`}>{weight}</span>
        </button>
      </td>
      <td>
        <button type="button" className={cell} onClick={() => actions.edit(row)} aria-label={`${interpolate(t.editSet, { n })}: ${amount}`}>
          <span key={amount} className="value-roll">{amount}</span>
        </button>
      </td>
      <td>
        <button
          type="button" aria-label={interpolate(saved ? t.saved : t.markSet, { n })} aria-pressed={saved !== null} aria-disabled={busy || undefined}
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

/** Cada paso con su peso, sus repeticiones y sus discos, a la vista; se pueden saltar por ejercicio. */
function Warmups({ exercise, started, busy, actions }: { exercise: WorkoutExercise; started: boolean; busy: boolean; actions: CardActions }) {
  return (
    <details open={!started} className="group text-label">
      <summary className="flex min-h-touch cursor-pointer list-none items-center gap-8 text-text-muted">
        <h3>{t.warmup.title}</h3>
        <span className="font-normal">{interpolate(t.warmup.done, { done: exercise.warmups.filter((w) => w.savedId).length, total: exercise.warmups.length })}</span>
        <CaretDown size={14} aria-hidden className="ml-auto group-open:rotate-180" />
      </summary>
      <ul className="flex flex-col">
        {exercise.warmups.map((w) => {
          const weight = formatNumber(w.weight);
          const plates = platesText(exercise, w.weight);
          return (
            <li key={w.setNumber}>
              <label className="flex min-h-touch cursor-pointer items-center gap-12 border-t border-border">
                <input
                  type="checkbox" className="size-24" checked={w.savedId !== null} onChange={() => { if (!busy) actions.toggleWarmup(w); }}
                  aria-label={interpolate(w.savedId ? t.warmup.unmark : t.warmup.mark, { weight })}
                />
                <span className="tabular-nums">{weight} {es.app.units[exercise.unit]} × {w.reps}</span>
                {plates && <span className="ml-auto text-right font-normal text-text-muted">{plates}</span>}
              </label>
            </li>
          );
        })}
      </ul>
      {!started && <Button variant="ghost" className="-ml-8 px-8!" onClick={actions.skipWarmups}>{t.warmup.skip}</Button>}
    </details>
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
      <p className={`max-w-[65ch] ${alert.code === "STRENGTH_HELD" || alert.code.startsWith("READY") ? "text-success" : "text-warning"}`}>{alertMessage(alert.code, alert.params, exercise.name.length)}</p>
      {isOffer && untouched && <Button variant="secondary" busy={busy} onClick={actions.acceptOffer}>{interpolate(t.offer, { weight: formatNumber(offer) })}</Button>}
    </div>
  );
}
