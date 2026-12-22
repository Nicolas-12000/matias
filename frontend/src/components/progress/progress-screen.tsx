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
import { generalTrend, loadBody, loadConsistency, loadHistory, loadMuscles, loadOverview, loadTotals, metWeeks, projectionEnd, RANGES, weeklyChange, type Body, type Consistency, type Point, type Range } from "@/lib/progress-data";
import { useChartWindow } from "@/lib/use-chart-window";
import { useViewState } from "@/lib/use-view-state";
import { formatDate, localDate } from "@/lib/workout-text";
import { HistoryList } from "./history-list";
import { HistoryStrip } from "./history-strip";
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
      loadConsistency(db, today), loadOverview(db, { today, range }), loadBody(db, { today, range: "all" }), loadMuscles(db, { today, range }), loadTotals(db, { today, range }),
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
  // Al empezar, el panel de fuerza ya muestra las series: repetirlas por músculo sería el mismo dato dos veces.
  // Sin ese panel, peso y entrenos van a lo ancho: lado a lado, uno de los dos quedaría casi vacío.
  const repeated = generalTrend(rows).length > 0;
  return (
    <div className="flex flex-col gap-24">
      <header className="flex flex-col gap-16 medium:flex-row medium:items-center medium:justify-between">
        {heading}
        <div className="medium:w-[360px]"><Segmented label={t.range} options={RANGE_OPTIONS} value={range} onChange={setRange} /></div>
      </header>
      <Tiles consistency={consistency} totals={totals} range={range} today={today} />
      <div className="grid gap-12 medium:gap-24 expanded:grid-cols-12">
        <StrengthPanel key={`strength-${range}`} rows={rows} range={range} today={today} />
        <BodyPanel key={`body-${range}`} body={body} range={range} today={today} beside={repeated} />
        {repeated && <MusclesPanel muscles={muscles} range={range} />}
        <HistoryPanel key={range} today={today} range={range} beside={repeated} />
      </div>
    </div>
  );
}

/** La conclusión de lo que se ve: cambia con el periodo y al mover la ventana. */
function bodyTitle({ trend }: Body, visible: Point[]): string {
  const b = t.body;
  const change = weeklyChange(visible) ?? trend.weeklyChangeKg;
  if (change !== null) {
    const kg = Math.round(change * 10) / 10;
    return kg === 0 ? b.steady : interpolate(kg < 0 ? b.down : b.up, { kg: formatNumber(Math.abs(kg)) });
  }
  return trend.averageKg === null ? b.title : interpolate(b.average, { kg: formatNumber(Math.round(trend.averageKg * 10) / 10) });
}

function BodyPanel({ body, range, today, beside = false }: { body: Body; range: Range; today: string; beside?: boolean }) {
  const b = t.body;
  const [logging, setLogging] = useState(false);
  const { trend } = body;
  const view = useChartWindow(body.average, RANGES[range], today);
  const average = view.inside(body.average);
  // Solo se proyecta desde hoy: con la ventana en el pasado ya se sabe lo que vino después.
  const projection = view.at.to === today ? projectionEnd(average.at(-1), trend.weeklyChangeKg, trend.projectedGoalDate) : null;
  const plan = body.expected;
  // La línea llega hasta donde llega la proyección, para compararlas.
  const expected = plan && view.at.to === today
    ? [...plan.points, ...(projection ? [{ date: projection.date, value: plan.at(projection.date) }] : [])]
    : plan ? view.inside(plan.points) : [];
  const now = average.at(-1)?.value;
  const off = plan && now !== undefined && view.at.to === today ? (now > plan.maxKg ? "above" : now < plan.minKg ? "below" : "within") : null;
  return (
    <Panel about={b.title} title={bodyTitle(body, average)} className={`expanded:col-span-12 ${beside ? "large:col-span-4" : ""}`}>
      {average.length > 0
        ? <LineChart fill points={average} dots={view.inside(body.daily)} goal={body.goal} projection={projection} expected={expected} bands={body.bands} unit={`${es.app.units.KG}, ${t.chart.average.toLowerCase()}`} name={b.title} height={260} />
        : <p className="max-w-[65ch] text-text-muted">{body.latest ? b.noneInRange : b.none}</p>}
      {plan && expected.length > 1 && average.length > 0 && (
        <div className="flex flex-col gap-4">
          <p aria-hidden className="flex flex-wrap gap-x-16 text-label font-normal text-text-muted">
            <span className="inline-flex items-center gap-8"><span className="h-[2px] w-16 bg-data" />{b.yours}</span>
            <span className="inline-flex items-center gap-8"><span className="h-[2px] w-16 bg-text-muted" />{b.expected}</span>
          </p>
          {off && <p role="status" className={off === "within" ? "text-text-muted" : "text-warning"}>{interpolate(b.status[off], { phase: es.progress.bands[plan.phase].toLowerCase(), kg: formatNumber(plan.at(today)) })}</p>}
        </div>
      )}
      {!plan && body.average.length > 0 && <p className="text-text-muted">{b.needsPhase}</p>}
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

function MusclesPanel({ muscles, range }: { muscles: MuscleSets[]; range: Range }) {
  const m = t.muscles;
  // Todos, también en cero: así se ve qué falta.
  const all = (Object.keys(es.routines.muscles) as Array<MuscleSets["muscle"]>).map((muscle) => muscles.find((own) => own.muscle === muscle) ?? { muscle, sets: 0 }).sort((a, b) => b.sets - a.sets);
  return (
    <Panel about={m.title} title={interpolate(m.in, { range: t.ranges[range].toLowerCase() })} className="expanded:col-span-6 large:col-span-4">
      {muscles.length > 0 ? <><MuscleBars fill muscles={all} /><p className="text-label font-normal text-text-muted">{m.help}</p></> : <p className="text-text-muted">{m.none}</p>}
    </Panel>
  );
}

function HistoryPanel({ today, range, beside }: { today: string; range: Range; beside: boolean }) {
  const h = t.history;
  const [limit, setLimit] = useState(PAGE);
  const history = useLive((db) => loadHistory(db, { today, range, limit }), [today, range, limit]);
  return (
    <Panel about={h.title} title={h.title} className={beside ? "expanded:col-span-6 large:col-span-4" : "expanded:col-span-12"}>
      {history?.total === 0 && <p className="text-text-muted">{h.empty}</p>}
      {/* Alto fijo o el del panel vecino: con años de entrenos la lista se desplaza por dentro. */}
      {history && history.total > 0 && (
        <div className={beside ? "relative flex-1 expanded:min-h-[320px]" : ""}>
          <div className={`scroll-pane flex max-h-[320px] flex-col py-8 ${beside ? "expanded:absolute expanded:inset-0 expanded:max-h-none" : ""}`}>
            <HistoryList rows={history.rows} />
            {history.total > limit && <Button variant="secondary" className="mt-16 shrink-0 self-start" onClick={() => setLimit(limit + PAGE)}>{h.more}</Button>}
          </div>
        </div>
      )}
    </Panel>
  );
}

function Tiles({ consistency, totals, range, today }: { consistency: Consistency | null; totals: { sessions: number; sets: number }; range: Range; today: string }) {
  const weeks = consistency && metWeeks(consistency.past, { today, range });
  const tiles = [
    // En la primera semana todavía no hay ninguna terminada: se ve la que va en curso.
    consistency && weeks && (weeks.of > 0
      ? { label: `${t.tiles.weeks}, ${t.ranges[range].toLowerCase()}`, value: interpolate(t.tiles.of, { done: weeks.met, planned: weeks.of }) }
      : { label: t.tiles.week, value: interpolate(t.tiles.of, { done: consistency.week.done, planned: consistency.week.planned }) }),
    { label: `${t.tiles.sessions}, ${t.ranges[range].toLowerCase()}`, value: String(totals.sessions) },
    { label: `${t.tiles.sets}, ${t.ranges[range].toLowerCase()}`, value: formatNumber(totals.sets) },
  ].filter((tile) => tile !== null);
  return (
    <dl aria-label={t.tiles.label} className="flex gap-12 medium:gap-24">
      {tiles.map(({ label, value }) => (
        <div key={label} className={`flex flex-1 flex-col-reverse justify-end gap-4 ${panelClass}`}>
          <dt className="text-label font-normal text-text-muted">{label}</dt>
          <dd className="font-serif text-title-2 whitespace-nowrap medium:text-title-1 expanded:text-display">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
