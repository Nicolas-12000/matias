// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { alertMessage, es, formatNumber, interpolate } from "@matias/i18n";
import type { WorkoutExercise } from "@matias/local-db";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { CheckMark } from "@/components/ui/check-mark";
import { RollingNumber } from "@/components/ui/rolling-number";
import { Sheet } from "@/components/ui/sheet";
import type { DayInfo } from "@/lib/today-data";
import { reasonOf } from "@/lib/workout-text";
import { DayRecords } from "./record";

const t = es.today;
export type IncompleteReason = keyof typeof t.incomplete.reasons;

/** Series y ejercicios que faltan, en palabras. */
export function missingText(exercises: WorkoutExercise[]): string {
  const missing = exercises.map((e) => new Set(e.rows.filter((r) => !r.saved).map((r) => r.setNumber)).size).filter((n) => n > 0);
  const sets = missing.reduce((a, b) => a + b, 0);
  return interpolate(t.incomplete.body, {
    sets: sets === 1 ? t.incomplete.set : interpolate(t.incomplete.sets, { n: sets }),
    exercises: missing.length === 1 ? t.incomplete.exercise : interpolate(t.incomplete.exercises, { n: missing.length }),
  });
}

export function IncompleteSheet({ exercises, busy, onClose, onFinish }: {
  exercises: WorkoutExercise[]; busy: boolean; onClose: () => void; onFinish: (reason?: IncompleteReason) => void;
}) {
  const [reason, setReason] = useState<IncompleteReason>();
  return (
    <Sheet title={t.incomplete.title} onClose={onClose}>
      <p>{missingText(exercises)}</p>
      <fieldset className="flex flex-col gap-8">
        <legend className="pb-8 text-label text-text-muted">{t.incomplete.why}</legend>
        <div className="flex flex-wrap gap-8">
          {(Object.keys(t.incomplete.reasons) as IncompleteReason[]).map((code) => (
            <button
              key={code} type="button" aria-pressed={reason === code} onClick={() => setReason(reason === code ? undefined : code)}
              className={`min-h-touch rounded-card border px-16 text-label ${reason === code ? "border-accent bg-surface-2" : "border-border text-text-muted"}`}
            >
              {t.incomplete.reasons[code]}
            </button>
          ))}
        </div>
      </fieldset>
      <div className="flex flex-col gap-8">
        <Button onClick={onClose}>{t.incomplete.back}</Button>
        <Button variant="secondary" busy={busy} onClick={() => onFinish(reason)}>{t.incomplete.confirm}</Button>
      </div>
    </Sheet>
  );
}

/** Los siete días. Recién terminado el entreno, el de hoy se llena delante de la persona. */
function WeekStrip({ days, trainedDays, today }: { days: DayInfo[]; trainedDays: number[]; today: number }) {
  const w = es.today.week;
  return (
    <ol aria-label={w.label} className="flex gap-8">
      {days.map((d) => {
        const done = trainedDays.includes(d.dayOfWeek);
        const day = es.app.days[d.dayOfWeek - 1]!;
        return (
          <li key={d.id} className="flex flex-1 flex-col items-center gap-8">
            <span aria-hidden className={`text-label ${d.dayOfWeek === today ? "" : "text-text-muted"}`}>{es.app.daysShort[d.dayOfWeek - 1]}</span>
            <span className="sr-only">{interpolate(done ? w.done : d.kind === "REST" ? w.rest : w.planned, { day })}</span>
            <span aria-hidden className={`relative flex size-32 items-center justify-center overflow-hidden rounded-full border medium:size-touch ${d.kind === "REST" && !done ? "rest-hatch" : ""} ${done ? "border-success" : "border-border"} ${done && d.dayOfWeek === today ? "day-filled" : ""}`}>
              {done && <><span className="fill absolute inset-0 rounded-full bg-success" /><CheckMark className="relative text-surface" /></>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** Al terminar: los récords, la semana, lo que cambia la próxima vez y los avisos que no se mostraron. */
export function SessionSummary({ next, notes, fresh, week, days, trainedDays, today, canReopen, busy, onReopen, onAgain }: {
  next: WorkoutExercise[]; notes: WorkoutExercise[]; fresh: boolean; week: { done: number; planned: number }; days: DayInfo[]; trainedDays: number[]; today: number;
  canReopen: boolean; busy: boolean; onReopen: () => void; onAgain: () => void;
}) {
  const changes = next.flatMap((e) => {
    const reason = reasonOf(e);
    const first = e.rows[0];
    if (!reason || first?.weight == null) return [];
    const { previous } = first;
    return [{ e, reason, weight: first.weight, goal: first.goal, was: previous?.unit === e.unit && previous.weight !== first.weight ? previous.weight : null }];
  });
  const alerts = notes.flatMap((e) => e.alerts.slice(1).map((a) => ({ e, a })));
  return (
    <section className={`mx-auto flex w-full max-w-[640px] flex-col gap-32 py-16 ${fresh ? "fresh" : ""}`} aria-labelledby="summary">
      <h2 id="summary" className="text-title-1">{t.summary.title}</h2>
      <DayRecords exercises={next} fresh={fresh} />
      <div className="flex flex-col gap-16">
        <WeekStrip days={days} trainedDays={trainedDays} today={today} />
        <p className="text-text-muted">{interpolate(t.summary.week, week)}</p>
      </div>
      <div className="flex flex-col gap-8">
        <h3 className="text-label text-text-muted">{t.summary.next}</h3>
        {changes.length === 0 ? <p>{t.summary.noChanges}</p> : (
          <ul className="flex flex-col">
            {changes.map(({ e, reason, weight, goal, was }, i) => (
              <li key={e.exerciseId} className="flex min-h-touch items-center justify-between gap-16 border-t border-border py-8">
                <span className="flex flex-col"><span>{e.name}</span><span className="text-label font-normal text-text-muted">{reason.chip}{was !== null && ` · ${interpolate(t.summary.was, { weight: formatNumber(was), unit: es.app.units[e.unit] })}`}</span></span>
                <span className="shrink-0 text-right font-medium"><RollingNumber from={fresh ? was : null} to={weight} order={i} /> {interpolate(t.summary.line, { unit: es.app.units[e.unit], goal })}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      {alerts.length > 0 && (
        <div className="flex flex-col gap-8">
          <h3 className="text-label text-text-muted">{t.summary.notes}</h3>
          <ul className="flex flex-col gap-12">
            {alerts.map(({ e, a }, i) => <li key={i}><span className="font-medium">{e.name}.</span> {alertMessage(a.code, a.params, e.name.length)}</li>)}
          </ul>
        </div>
      )}
      <div className="flex flex-wrap gap-8">
        {canReopen && <Button variant="secondary" busy={busy} onClick={onReopen}>{t.summary.reopen}</Button>}
        <Button variant="ghost" busy={busy} onClick={onAgain} className="first:-ml-16">{t.summary.again}</Button>
      </div>
    </section>
  );
}
