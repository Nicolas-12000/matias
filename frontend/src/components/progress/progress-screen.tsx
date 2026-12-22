// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { Plus } from "@phosphor-icons/react/dist/ssr/Plus";
import { es, formatNumber, interpolate } from "@matias/i18n";
import { Link } from "@/components/ui/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/choice";
import { EmptyState } from "@/components/ui/empty-state";
import { MuscleBars, type MuscleSets } from "@/components/ui/muscle-bars";
import { Panel, panelClass } from "@/components/ui/panel";
import { useLive } from "@/lib/db";
import { loadBody, loadConsistency, loadHistory, loadMuscles, loadOverview, loadTotals, RANGES, type Body, type Consistency, type Range } from "@/lib/progress-data";
import { useChartWindow } from "@/lib/use-chart-window";
import { useViewState } from "@/lib/use-view-state";
import { formatDate, localDate, shiftDate } from "@/lib/workout-text";
import { HistoryList } from "./history-list";
import { HistoryStrip } from "./history-strip";
import { Heatmap } from "./heatmap";
import { LineChart } from "./line-chart";
import { StrengthPanel } from "./strength-panel";
import { LogWeightSheet } from "./weight-sheet";

const t = es.progress;
const PAGE = 10;
const RANGE_OPTIONS = (Object.keys(RANGES) as Range[]).map((value) => ({ value, label: t.ranges[value] }));
const isRange = (value: string | null): value is Range => value !== null && value in RANGES;

export function ProgressScreen() {
  const today = localDate();
  const [storedRange, setRange] = useViewState("range");
  const range: Range = isRange(storedRange) ? storedRange : "12w";
  const data = useLive(async (db) => {
    const [consistency, rows, body, muscles, totals] = await Promise.all([
      loadConsistency(db, today), loadOverview(db, { today, range }), loadBody(db, { today, range: "all" }), loadMuscles(db, today).then(async (now) => (now.length > 0 ? { muscles: now, past: false } : { muscles: await loadMuscles(db, shiftDate(today, -7)), past: true })), loadTotals(db, { today, range }),
    ]);
    return { consistency, rows, body, muscles, totals };
  }, [today, range]);

  const heading = <h1 className="text-title-1">{t.title}</h1>;
  if (!data) return heading;
  const { consistency, rows, body, muscles, totals } = data;
  if ((consistency?.total ?? totals.sessions) === 0 && rows.length === 0 && body.latest === null) {
    return (
      <div className="flex flex-1 flex-col gap-24">
        {heading}
        <EmptyState title={t.empty.title} body={t.empty.body}>
          <Link href="/app" className="braided inline-flex min-h-touch items-center rounded-card bg-accent px-24 text-label text-accent-contrast">{t.empty.action}</Link>
        </EmptyState>
        <BodyPanel body={body} range={range} today={today} />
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
        <StrengthPanel key={`strength-${range}`} rows={rows} range={range} today={today} />
        <BodyPanel key={`body-${range}`} body={body} range={range} today={today} />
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
      <dl className="mt-auto grid grid-cols-3 gap-12 border-t border-border pt-16">
        {([[c.current, streak], [c.best, consistency.best], [c.total, consistency.total]] as const).map(([label, value]) => (
          <div key={label} className="flex flex-col-reverse justify-end"><dt className="text-label font-normal text-text-muted">{label}</dt><dd className="font-serif text-title-2">{value}</dd></div>
        ))}
      </dl>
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

function BodyPanel({ body, range, today }: { body: Body; range: Range; today: string }) {
  const b = t.body;
  const [logging, setLogging] = useState(false);
  const { trend } = body;
  const view = useChartWindow(body.average, RANGES[range], today);
  const average = view.inside(body.average);
  return (
    <Panel about={b.title} title={bodyTitle(body)} className="expanded:col-span-12 large:col-span-4">
      {average.length > 0
        ? <LineChart fill points={average} dots={view.inside(body.daily)} goal={body.goal} bands={body.bands} unit={`${es.app.units.KG}, ${t.chart.average.toLowerCase()}`} name={b.title} height={260} />
        : <p className="max-w-[65ch] text-text-muted">{body.latest ? b.noneInRange : b.none}</p>}
      {body.average.length > 2 && <HistoryStrip points={body.average} at={view.at} bounds={view.bounds} name={b.title} onChange={view.set} />}
      {body.average.length > 0 && trend.weeklyChangeKg === null && <p className="text-text-muted">{b.needsMore}</p>}
      {trend.projectedGoalDate && <p className="text-text-muted">{interpolate(b.projection, { date: formatDate(trend.projectedGoalDate) })}</p>}
      <div className="mt-auto flex flex-wrap items-center gap-16">
        <Button variant="secondary" className="flex-1" onClick={() => setLogging(true)}><Plus size={16} aria-hidden />{b.log}</Button>
        {body.goal === null && body.latest && <Link href="/app/profile" className="inline-flex min-h-touch items-center text-label text-accent underline underline-offset-4">{b.setGoal}</Link>}
      </div>
      {logging && <LogWeightSheet latest={body.latest?.weightKg ?? null} today={today} onClose={() => setLogging(false)} />}
    </Panel>
  );
}

/** Un lunes la semana está vacía: mientras no haya series se ve la anterior, y el título lo dice. */
function MusclesPanel({ muscles, past }: { muscles: MuscleSets[]; past: boolean }) {
  const m = t.muscles;
  const title = past && muscles.length > 0 ? m.lastWeek : m.title;
  // Todos, también en cero: así se ve qué falta.
  const all = (Object.keys(es.routines.muscles) as Array<MuscleSets["muscle"]>).map((muscle) => muscles.find((own) => own.muscle === muscle) ?? { muscle, sets: 0 }).sort((a, b) => b.sets - a.sets);
  return (
    <Panel about={title} title={title} className="expanded:col-span-6 large:col-span-3">
      {muscles.length > 0 ? <><MuscleBars muscles={all} /><p className="text-label font-normal text-text-muted">{m.help}</p></> : <p className="text-text-muted">{m.none}</p>}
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
