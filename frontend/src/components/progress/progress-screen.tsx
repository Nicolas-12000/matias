// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { Plus } from "@phosphor-icons/react/dist/ssr/Plus";
import { es, formatNumber, interpolate } from "@matias/i18n";
import { Link } from "@/components/ui/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Segmented, ToggleChip } from "@/components/ui/choice";
import { EmptyState } from "@/components/ui/empty-state";
import { MuscleBars, type MuscleSets } from "@/components/ui/muscle-bars";
import { Panel, panelClass } from "@/components/ui/panel";
import { useLive } from "@/lib/db";
import { loadBody, loadConsistency, loadHistory, loadMuscles, loadStrength, loadTotals, RANGES, type Body, type Consistency, type Range, type Strength } from "@/lib/progress-data";
import { useViewState } from "@/lib/use-view-state";
import { formatDate, localDate, shiftDate } from "@/lib/workout-text";
import { HistoryList } from "./history-list";
import { Heatmap } from "./heatmap";
import { LineChart } from "./line-chart";
import { strengthTitle } from "./strength-title";
import { LogWeightSheet } from "./weight-sheet";

const t = es.progress;
const QUICK_EXERCISES = 5;
const PAGE = 10;
const RANGE_OPTIONS = (Object.keys(RANGES) as Range[]).map((value) => ({ value, label: t.ranges[value] }));
const STRENGTH_VIEWS = [{ value: "absolute", label: t.strength.absolute }, { value: "relative", label: t.strength.relativeShort }] as const;
const isRange = (value: string | null): value is Range => value !== null && value in RANGES;

export function ProgressScreen() {
  const today = localDate();
  const [storedRange, setRange] = useViewState("range");
  const [exerciseId, setExercise] = useViewState("exercise");
  const range: Range = isRange(storedRange) ? storedRange : "12w";
  const data = useLive(async (db) => {
    const [consistency, strength, body, muscles, totals] = await Promise.all([
      loadConsistency(db, today), loadStrength(db, { today, range, exerciseId }), loadBody(db, { today, range }), loadMuscles(db, today).then(async (now) => (now.length > 0 ? { muscles: now, past: false } : { muscles: await loadMuscles(db, shiftDate(today, -7)), past: true })), loadTotals(db, { today, range }),
    ]);
    return { consistency, strength, body, muscles, totals };
  }, [today, range, exerciseId]);

  const heading = <h1 className="text-title-1">{t.title}</h1>;
  if (!data) return heading;
  const { consistency, strength, body, muscles, totals } = data;
  if (strength.options.length === 0 && body.latest === null) {
    return (
      <div className="flex flex-1 flex-col gap-24">
        {heading}
        <EmptyState title={t.empty.title} body={t.empty.body}>
          <Link href="/app" className="braided inline-flex min-h-touch items-center rounded-card bg-accent px-24 text-label text-accent-contrast">{t.empty.action}</Link>
        </EmptyState>
        <BodyPanel body={body} today={today} />
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-24">
      <header className="flex flex-col gap-16 medium:flex-row medium:items-center medium:justify-between">
        {heading}
        <div className="medium:w-[360px]"><Segmented label={t.range} options={RANGE_OPTIONS} value={range} onChange={setRange} /></div>
      </header>
      <Tiles consistency={consistency} totals={totals} body={body} range={range} />
      <div className="grid gap-12 medium:gap-24 expanded:grid-cols-12">
        <StrengthPanel strength={strength} onPick={setExercise} />
        <BodyPanel body={body} today={today} />
        <ConsistencyPanel consistency={consistency} />
        <MusclesPanel {...muscles} />
        <HistoryPanel key={range} today={today} range={range} />
      </div>
    </div>
  );
}

function ConsistencyPanel({ consistency }: { consistency: Consistency | null }) {
  const c = t.consistency;
  const span = "expanded:col-span-12 large:col-span-5";
  if (!consistency) return <Panel about={c.title} title={c.title} className={span}><p className="text-text-muted">{c.noPlan}</p></Panel>;
  const { week, streak } = consistency;
  const weekText = interpolate(c.week, { done: week.done, planned: week.planned });
  const title = streak >= 2 ? interpolate(c.streak, { n: streak }) : week.met ? c.weekMet : weekText;
  return (
    <Panel about={c.title} title={title} className={span}>
      {title !== weekText && <p className="-mt-12 text-text-muted">{weekText}</p>}
      <Heatmap weeks={consistency.weeks} mostSets={consistency.mostSets} />
    </Panel>
  );
}

function StrengthPanel({ strength, onPick }: { strength: Strength; onPick: (id: string) => void }) {
  const s = t.strength;
  const [stored, setView] = useViewState("strength");
  const { options, exercise, points, bands } = strength;
  if (!exercise) return null;
  const quick = options.slice(0, QUICK_EXERCISES);
  const canCompare = strength.relative.length >= 3;
  const relative = canCompare && stored === "relative";
  const seconds = exercise.measure === "SECONDS";
  const what = relative ? s.relative : seconds ? s.seconds : s.oneRepMax;
  return (
    <Panel
      about={s.title} title={strengthTitle(strength)} className="expanded:col-span-12 large:col-span-8"
      action={canCompare && <div className="w-[200px]"><Segmented small label={s.view} options={STRENGTH_VIEWS} value={relative ? "relative" : "absolute"} onChange={setView} /></div>}
    >
      <div role="group" aria-label={s.pick} className="no-scrollbar -mx-16 flex gap-8 overflow-x-auto px-16 medium:-mx-24 medium:px-24 expanded:mx-0 expanded:flex-wrap expanded:px-0">
        {quick.map((o) => <ToggleChip key={o.id} label={o.name} pressed={o.id === exercise.id} onToggle={() => onPick(o.id)} />)}
      </div>
      {options.length > QUICK_EXERCISES && (
        <select aria-label={s.pick} value={exercise.id} onChange={(e) => onPick(e.target.value)} className="min-h-touch w-full rounded-field bg-surface-2 px-12 medium:w-auto medium:self-start">
          {options.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
        </select>
      )}
      {points.length > 0 && (
        <div key={`${exercise.id}${relative}`} className="flex flex-col gap-8">
          <p className="text-label text-text-muted">{what}</p>
          <LineChart points={relative ? strength.relative : points} bands={bands} unit={relative ? s.times : seconds ? es.app.amount.SECONDS : es.app.units.KG} name={`${what}, ${exercise.name}`} height={260} />
          {points.length < 3 ? <p className="text-text-muted">{s.needsMore}</p> : !seconds && <p className="max-w-[65ch] text-label font-normal text-text-muted">{relative ? s.relativeHow : s.how}</p>}
        </div>
      )}
      {points.length === 0 && <p className="text-text-muted">{strength.needsBodyWeight ? s.needsBodyWeight : s.noneInRange}</p>}
    </Panel>
  );
}

function bodyTitle({ trend }: Body): string {
  const b = t.body;
  if (trend.weeklyChangeKg !== null) {
    const kg = Math.round(trend.weeklyChangeKg * 10) / 10;
    return kg === 0 ? b.steady : interpolate(kg < 0 ? b.down : b.up, { kg: formatNumber(Math.abs(kg)) });
  }
  return trend.averageKg === null ? b.title : interpolate(b.average, { kg: formatNumber(Math.round(trend.averageKg * 10) / 10) });
}

function BodyPanel({ body, today }: { body: Body; today: string }) {
  const b = t.body;
  const [logging, setLogging] = useState(false);
  const { trend } = body;
  return (
    <Panel about={b.title} title={bodyTitle(body)} className="expanded:col-span-12 large:col-span-4">
      {body.average.length > 0
        ? <LineChart points={body.average} dots={body.daily} goal={body.goal} bands={body.bands} unit={`${es.app.units.KG}, ${t.chart.average.toLowerCase()}`} name={b.title} height={260} />
        : <p className="max-w-[65ch] text-text-muted">{b.none}</p>}
      {body.average.length > 0 && trend.weeklyChangeKg === null && <p className="text-text-muted">{b.needsMore}</p>}
      {trend.projectedGoalDate && <p className="text-text-muted">{interpolate(b.projection, { date: formatDate(trend.projectedGoalDate) })}</p>}
      {body.goal === null && body.latest && <Link href="/app/profile" className="inline-flex min-h-touch items-center self-start text-label text-accent underline underline-offset-4">{b.setGoal}</Link>}
      <Button variant="secondary" className="mt-auto" onClick={() => setLogging(true)}><Plus size={16} aria-hidden />{b.log}</Button>
      {logging && <LogWeightSheet latest={body.latest?.weightKg ?? null} today={today} onClose={() => setLogging(false)} />}
    </Panel>
  );
}

/** Un lunes la semana está vacía: mientras no haya series se ve la anterior, y el título lo dice. */
function MusclesPanel({ muscles, past }: { muscles: MuscleSets[]; past: boolean }) {
  const m = t.muscles;
  const title = past && muscles.length > 0 ? m.lastWeek : m.title;
  return (
    <Panel about={title} title={title} className="expanded:col-span-6 large:col-span-3">
      {muscles.length > 0 ? <><MuscleBars muscles={muscles} /><p className="text-label font-normal text-text-muted">{m.help}</p></> : <p className="text-text-muted">{m.none}</p>}
    </Panel>
  );
}

function HistoryPanel({ today, range }: { today: string; range: Range }) {
  const h = t.history;
  const [limit, setLimit] = useState(PAGE);
  const history = useLive((db) => loadHistory(db, { today, range, limit }), [today, range, limit]);
  return (
    <Panel about={h.title} title={h.title} className="expanded:col-span-6 large:col-span-4">
      {history?.total === 0 && <p className="text-text-muted">{h.empty}</p>}
      {/* Alto fijo: con años de entrenos el panel sigue igual y la lista se desplaza por dentro. */}
      {history && history.total > 0 && (
        <div className="scroll-pane flex max-h-[320px] flex-col py-8">
          <HistoryList rows={history.rows} />
          {history.total > limit && <Button variant="secondary" className="mt-16 shrink-0 self-start" onClick={() => setLimit(limit + PAGE)}>{h.more}</Button>}
        </div>
      )}
    </Panel>
  );
}

function Tiles({ consistency, totals, body, range }: { consistency: Consistency | null; totals: { sessions: number; sets: number }; body: Body; range: Range }) {
  const { averageKg } = body.trend;
  const tiles = [
    consistency && { label: t.tiles.week, value: interpolate(t.tiles.of, { done: consistency.week.done, planned: consistency.week.planned }) },
    { label: `${t.tiles.sessions}, ${t.ranges[range].toLowerCase()}`, value: String(totals.sessions) },
    { label: `${t.tiles.sets}, ${t.ranges[range].toLowerCase()}`, value: formatNumber(totals.sets) },
    averageKg !== null && { label: t.tiles.weight, value: `${formatNumber(Math.round(averageKg * 10) / 10)} ${es.app.units.KG}` },
  ].filter((tile) => tile !== null && tile !== false);
  return (
    <dl aria-label={t.tiles.label} className="grid grid-cols-2 gap-12 medium:gap-24 expanded:flex">
      {tiles.map(({ label, value }) => (
        <div key={label} className={`flex flex-1 flex-col-reverse justify-end gap-4 ${panelClass}`}>
          <dt className="text-label font-normal text-text-muted">{label}</dt>
          <dd className="font-serif text-title-1 expanded:text-display">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
