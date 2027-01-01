// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { Pause } from "@phosphor-icons/react/dist/ssr/Pause";
import { es, interpolate } from "@matias/i18n";
import type { WorkoutExercise } from "@matias/local-db";
import { useState } from "react";
import { SessionSheet } from "@/components/progress/session-sheet";
import { Button } from "@/components/ui/button";
import { CheckMark } from "@/components/ui/check-mark";
import { MuscleBars } from "@/components/ui/muscle-bars";
import { Panel, panelClass } from "@/components/ui/panel";
import { RollingNumber } from "@/components/ui/rolling-number";
import { useLive } from "@/lib/db";
import { loadMuscles, loadSession } from "@/lib/progress-data";
import type { TodayData } from "@/lib/today-data";
import { loadKind } from "@matias/engine";
import { loadText } from "@/lib/load-text";
import { alertText, dayOfWeek, formatDate, reasonOf, setsText } from "@/lib/workout-text";
import { weekText } from "@/lib/pause-text";
import { DayRecords } from "./record";
import { dayState } from "./week-overview";

const t = es.today.summary;
/** Más que esto no fue un entreno seguido: se reabrió después. */
const MAX_MINUTES = 360;

function duration({ startedAt, finishedAt }: { startedAt: string; finishedAt?: string | null }): string | null {
  const minutes = finishedAt ? Math.max(1, Math.round((Date.parse(finishedAt) - Date.parse(startedAt)) / 60_000)) : 0;
  if (minutes === 0 || minutes > MAX_MINUTES) return null;
  return minutes < 60 ? interpolate(t.minutes, { m: minutes }) : interpolate(t.hours, { h: Math.floor(minutes / 60), m: minutes % 60 });
}

/** Al terminar: lo que se hizo hoy junto a lo que toca la próxima vez, la semana y el siguiente entreno. */
export function SessionSummary({ data, finished, notes, fresh, busy, onReopen, onAgain, onPickDay }: {
  data: TodayData; finished: NonNullable<TodayData["finished"]>; notes: WorkoutExercise[]; fresh: boolean;
  busy: boolean; onReopen: () => void; onAgain: () => void; onPickDay: (id: string) => void;
}) {
  const [correcting, setCorrecting] = useState(false);
  const { session } = finished;
  const live = useLive(async (db) => ({ detail: await loadSession(db, session.id), muscles: await loadMuscles(db, { today: data.date, range: "week" }) }), [session.id, data.date]);
  const groups = live?.detail?.groups ?? [];
  const setCount = groups.reduce((sum, g) => sum + g.sets.filter((s) => s.side !== "RIGHT").length, 0);
  const alerts = notes.flatMap((e) => e.alerts.slice(1).map((a) => ({ e, a })));
  const time = duration(session);
  const stats = [time && [t.stats.time, time], [t.stats.sets, setCount], [t.stats.exercises, groups.length]].filter((s) => s !== null && s !== "") as Array<[string, string | number]>;
  return (
    <div className={`grid gap-24 large:grid-cols-[minmax(0,1fr)_340px] large:items-start ${fresh ? "fresh" : ""}`}>
      <section aria-labelledby="summary" className="flex min-w-0 flex-col gap-32 expanded:rounded-card expanded:border expanded:border-border expanded:bg-surface expanded:p-24">
        <header className="flex flex-col gap-24 medium:flex-row medium:items-end medium:justify-between">
          <div className="flex flex-col gap-4">
            <p className="text-label text-text-muted first-letter:uppercase">{formatDate(session.localDate, "long")}</p>
            <h2 id="summary" className="text-title-1">{t.title}</h2>
          </div>
          <dl className="flex gap-32">
            {stats.map(([label, value]) => <div key={label} className="flex flex-col-reverse"><dt className="text-label font-normal text-text-muted">{label}</dt><dd className="text-metric">{value}</dd></div>)}
          </dl>
        </header>
        <DayRecords exercises={data.exercises} fresh={fresh} />
        <table className="block w-full medium:table">
          <thead className="sr-only text-left text-label text-text-muted medium:not-sr-only medium:table-header-group">
            <tr><th className="pb-8 font-medium">{es.progress.strength.pick}</th><th className="pb-8 font-medium">{t.today}</th><th className="pb-8 text-right font-medium">{t.next}</th></tr>
          </thead>
          <tbody className="block medium:table-row-group">
            {data.exercises.map((e, i) => <ExerciseRow key={e.exerciseId} exercise={e} order={i} fresh={fresh} done={groups.find((g) => g.exerciseId === e.exerciseId)} />)}
          </tbody>
        </table>
        {alerts.length > 0 && (
          <div className="flex flex-col gap-8">
            <h3 className="text-label text-text-muted">{t.notes}</h3>
            <ul className="flex flex-col gap-12">
              {alerts.map(({ e, a }, i) => <li key={i} className="max-w-[65ch]"><span className="font-medium">{e.name}.</span> {alertText(e, a, true)}</li>)}
            </ul>
          </div>
        )}
        <div className="flex flex-wrap gap-8">
          {finished.canReopen && <Button variant="secondary" busy={busy} onClick={onReopen}>{t.reopen}</Button>}
          <Button variant="secondary" onClick={() => setCorrecting(true)}>{t.correct}</Button>
          <Button variant="ghost" busy={busy} onClick={onAgain}>{t.again}</Button>
        </div>
      </section>
      <div className="grid gap-24 medium:grid-cols-2 medium:items-start large:grid-cols-1">
        <Panel about={t.weekTitle} title={t.weekTitle}>
          <WeekStrip data={data} />
          <p className="text-text-muted">{weekText(t.week, data)}</p>
          {live && live.muscles.length > 0 && <div className="border-t border-border pt-16"><MuscleBars muscles={live.muscles} /></div>}
        </Panel>
        <Upcoming data={data} onPick={onPickDay} />
      </div>
      {correcting && <SessionSheet id={session.id} title={data.day?.title || formatDate(session.localDate)} onClose={() => setCorrecting(false)} />}
    </div>
  );
}

type Done = NonNullable<Awaited<ReturnType<typeof loadSession>>>["groups"][number];

function ExerciseRow({ exercise: e, done, order, fresh }: { exercise: WorkoutExercise; done: Done | undefined; order: number; fresh: boolean }) {
  const reason = reasonOf(e);
  const first = e.rows[0];
  const weight = first?.weight ?? null;
  const was = done && first?.previous?.unit === e.unit && first.previous.weight !== weight ? first.previous.weight : null;
  const loaded = weight !== null && weight > 0;
  const kind = loadKind(e.config);
  return (
    <tr className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-16 gap-y-4 border-t border-border py-12 medium:table-row medium:align-top">
      <th scope="row" className="col-span-2 text-left font-medium medium:py-12 medium:pr-24">{e.name}</th>
      <td className="text-text-muted medium:py-12 medium:pr-24">{done ? setsText(done.sets, done.measure, kind) : t.notDone}</td>
      <td className="text-right whitespace-nowrap medium:py-12">
        {first && weight !== null && (
          <span className="font-medium">
            <span className="font-normal text-text-muted medium:sr-only">{t.nextShort} </span>
            {loaded ? kind === "NORMAL" ? <><RollingNumber from={fresh ? was : null} to={weight} order={order} /> {interpolate(t.line, { unit: es.app.units[e.unit], goal: first.goal })}</> : `${loadText(kind, weight, e.unit)} × ${first.goal}` : `${first.goal} ${es.app.amount[e.config.measure]}`}
          </span>
        )}
        {reason && <span className="block text-label font-normal text-text-muted">{reason.chip}{was !== null && was > 0 && ` · ${interpolate(t.was, { load: loadText(kind, was, e.unit) })}`}</span>}
      </td>
    </tr>
  );
}

/** Los siete días. Recién terminado el entreno, el de hoy se llena delante de la persona. */
function WeekStrip({ data }: { data: TodayData }) {
  const w = es.today.week;
  const today = dayOfWeek();
  return (
    <ol aria-label={w.label} className="flex justify-between">
      {data.days.map((d) => {
        const mark = dayState(data, d);
        const done = mark === "done";
        const day = es.app.days[d.dayOfWeek - 1]!;
        return (
          <li key={d.id} className="flex flex-col items-center gap-8">
            <span aria-hidden className={`text-label ${d.dayOfWeek === today ? "underline decoration-2 underline-offset-4" : "text-text-muted"}`}>{es.app.daysShort[d.dayOfWeek - 1]}</span>
            <span className="sr-only">{interpolate(w[mark], { day })}</span>
            <span aria-hidden className={`relative flex size-32 items-center justify-center overflow-hidden rounded-full border ${mark === "rest" ? "rest-hatch" : ""} ${done ? "border-success" : "border-border"} ${done && d.dayOfWeek === today ? "day-filled" : ""}`}>
              {mark === "paused" && <Pause size={16} weight="bold" className="text-text-muted" />}
              {done && <><span className="fill absolute inset-0 rounded-full bg-success" /><CheckMark className="relative text-surface" /></>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** El siguiente entreno del plan; la próxima semana también cuenta. */
function Upcoming({ data, onPick }: { data: TodayData; onPick: (id: string) => void }) {
  const today = dayOfWeek();
  const ahead = [...data.days.filter((d) => d.dayOfWeek > today), ...data.days.filter((d) => d.dayOfWeek <= today)];
  const next = ahead.find((d) => d.kind === "WORKOUT" && d.id !== data.day?.id);
  if (!next) return null;
  const day = es.app.days[next.dayOfWeek - 1]!;
  return (
    <section aria-label={t.upcoming} className={`flex flex-col gap-4 ${panelClass}`}>
      <p className="text-label text-text-muted">{t.upcoming}, {(next.dayOfWeek === (today % 7) + 1 ? t.tomorrow : day).toLowerCase()}</p>
      <h2 className="text-title-2">{next.title || day}</h2>
      <p className="text-text-muted">{next.exercises === 1 ? es.today.picker.oneExercise : interpolate(es.today.picker.exercises, { n: next.exercises })}</p>
      <Button variant="secondary" className="mt-12 self-start" onClick={() => onPick(next.id)}>{t.see}</Button>
    </section>
  );
}
