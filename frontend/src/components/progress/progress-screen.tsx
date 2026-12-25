// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { FilePdf } from "@phosphor-icons/react/dist/ssr/FilePdf";
import { PawPrint } from "@phosphor-icons/react/dist/ssr/PawPrint";
import { Plus } from "@phosphor-icons/react/dist/ssr/Plus";
import { es, formatNumber, interpolate } from "@matias/i18n";
import { Link } from "@/components/ui/link";
import { useContext, useState } from "react";
import { HuellasSheet, ReportSheet } from "@/components/share-sheets";
import { Button } from "@/components/ui/button";
import { RestingMatias } from "@/components/ui/matias";
import { Segmented } from "@/components/ui/choice";
import { EmptyState } from "@/components/ui/empty-state";
import { MuscleBars, type MuscleSets } from "@/components/ui/muscle-bars";
import { Panel, panelClass } from "@/components/ui/panel";
import { AthleteDb, useLive } from "@/lib/db";
import { loadBody, loadConsistency, loadHistory, loadMuscles, loadOverview, loadTotals, metWeeks, projectionEnd, RANGES, weeklyChange, type Body, type Consistency, type Point, type Range } from "@/lib/progress-data";
import { useViewState } from "@/lib/use-view-state";
import { formatDate, localDate } from "@/lib/workout-text";
import { HistoryList } from "./history-list";
import { LineChart } from "./line-chart";
import { StrengthPanel } from "./strength-panel";
import { aimText, PaceDetail, paceMessage } from "./pace-detail";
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
      loadConsistency(db, today), loadOverview(db, { today, range }), loadBody(db, { today, range }), loadMuscles(db, { today, range }), loadTotals(db, { today, range }),
    ]);
    return { consistency, rows, body, muscles, totals };
  }, [today, range]);

  const athlete = useContext(AthleteDb) !== null;
  const [sharing, setSharing] = useState<"huellas" | "report" | null>(null);
  const heading = !athlete && <h1 className="text-title-1">{t.title}</h1>;
  if (!data) return heading;
  const { consistency, rows, body, muscles, totals } = data;
  if ((consistency?.total ?? totals.sessions) === 0 && rows.length === 0 && body.latest === null) {
    if (athlete) return <div className="flex flex-col items-center gap-16 py-32 text-center text-text-muted"><RestingMatias /><p>{es.coaching.athlete.noProgress}</p></div>;
    return (
      <div className="flex flex-1 flex-col gap-24">
        {heading}
        <EmptyState title={t.empty.title} body={t.empty.body}>
          <Link href="/app" className="braided inline-flex min-h-touch items-center rounded-card bg-accent px-24 text-label text-accent-contrast">{t.empty.action}</Link>
          {/* La de la rutina no necesita ningún entreno: se puede presumir desde el primer día. */}
          <Button variant="secondary" aria-haspopup="dialog" onClick={() => setSharing("huellas")}><PawPrint size={16} aria-hidden />{es.share.huellas.action}</Button>
        </EmptyState>
        <BodyPanel body={body} today={today} />
        {sharing === "huellas" && <HuellasSheet range={range} onClose={() => setSharing(null)} />}
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-24">
      <header className="flex flex-col gap-16 expanded:flex-row expanded:items-center expanded:justify-between">
        {heading}
        {!athlete && (
          <div className="flex gap-8 expanded:order-last">
            <Button variant="secondary" className="flex-1" aria-haspopup="dialog" onClick={() => setSharing("huellas")}><PawPrint size={16} aria-hidden />{es.share.huellas.action}</Button>
            <Button variant="secondary" className="flex-1 whitespace-nowrap" aria-haspopup="dialog" onClick={() => setSharing("report")}><FilePdf size={16} aria-hidden />{es.share.report.action}</Button>
          </div>
        )}
        <div className="expanded:ml-auto expanded:w-[360px]"><Segmented label={t.range} options={RANGE_OPTIONS} value={range} onChange={setRange} /></div>
      </header>
      {sharing === "huellas" && <HuellasSheet range={range} onClose={() => setSharing(null)} />}
      {sharing === "report" && <ReportSheet range={range} onClose={() => setSharing(null)} />}
      <Tiles consistency={consistency} totals={totals} range={range} today={today} />
      <div className="grid gap-12 medium:gap-24 expanded:grid-cols-12">
        <StrengthPanel key={`strength-${range}`} rows={rows} range={range} today={today} />
        <BodyPanel key={`body-${range}`} body={body} today={today} />
        {/* Según el espacio que quede junto a la barra, no según la ventana. */}
        <div className="@container expanded:col-span-12">
          <div className="grid gap-12 medium:gap-24 @min-[560px]:grid-cols-2">
            <MusclesPanel muscles={muscles} range={range} />
            <HistoryPanel key={range} today={today} range={range} />
          </div>
        </div>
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

function BodyPanel({ body, today }: { body: Body; today: string }) {
  const b = t.body;
  // Un entrenador mira el peso, no lo registra (REQ-COACH-5).
  const athlete = useContext(AthleteDb) !== null;
  const [logging, setLogging] = useState(false);
  const { trend } = body;
  const { average } = body;
  const projection = projectionEnd(average.at(-1), trend.weeklyChangeKg, trend.projectedGoalDate);
  const plan = body.expected;
  const { pace } = body;
  const goalDate = trend.projectedGoalDate && <p className="text-text-muted">{interpolate(b.projection, { date: formatDate(trend.projectedGoalDate) })}</p>;
  return (
    <Panel about={b.title} title={pace ? b.title : bodyTitle(body, average)} className="expanded:col-span-12">
      {average.length > 0
        ? <LineChart fill points={average} dots={body.daily} goal={body.goal} projection={projection} expected={plan ?? []} bands={body.bands} unit={`${es.app.units.KG}, ${t.chart.average.toLowerCase()}`} name={b.title} height={260} />
        : <p className="max-w-[65ch] text-text-muted">{body.latest ? b.noneInRange : b.none}</p>}
      {pace && body.average.length > 0 && <div className="flex flex-col gap-4"><p role="status">{paceMessage(pace)}</p><p className="text-label font-normal text-text-muted">{interpolate(es.profile.pace.aim, { aim: aimText(pace.phase, pace.prefs).toLowerCase() })}</p></div>}
      {!pace && body.average.length > 0 && <p className="text-text-muted">{b.needsPhase}</p>}
      {!pace && body.average.length > 0 && trend.weeklyChangeKg === null && <p className="text-text-muted">{b.needsMore}</p>}
      {!pace && goalDate}
      {pace && pace.state !== "INSUFFICIENT" && <PaceDetail pace={pace}>{goalDate}</PaceDetail>}
      {!athlete && <div className="mt-auto flex flex-wrap items-center gap-16">
        <Button variant="secondary" className="flex-1 medium:flex-none" onClick={() => setLogging(true)}><Plus size={16} aria-hidden />{b.log}</Button>
        {body.goal === null && body.latest && <Link href="/app/profile" className="inline-flex min-h-touch items-center text-label text-accent underline underline-offset-4">{b.setGoal}</Link>}
      </div>}
      {logging && <LogWeightSheet latest={body.latest?.weightKg ?? null} today={today} onClose={() => setLogging(false)} />}
    </Panel>
  );
}

function MusclesPanel({ muscles, range }: { muscles: MuscleSets[]; range: Range }) {
  const m = t.muscles;
  // Todos, también en cero: así se ve qué falta.
  const all = (Object.keys(es.routines.muscles) as Array<MuscleSets["muscle"]>).map((muscle) => muscles.find((own) => own.muscle === muscle) ?? { muscle, sets: 0 }).sort((a, b) => b.sets - a.sets);
  return (
    <Panel about={m.title} title={interpolate(m.in, { range: t.ranges[range].toLowerCase() })}>
      {muscles.length > 0 ? <><MuscleBars fill muscles={all} /><p className="text-label font-normal text-text-muted">{m.help}</p></> : <p className="text-text-muted">{m.none}</p>}
    </Panel>
  );
}

function HistoryPanel({ today, range }: { today: string; range: Range }) {
  const h = t.history;
  const [limit, setLimit] = useState(PAGE);
  const history = useLive((db) => loadHistory(db, { today, range, limit }), [today, range, limit]);
  return (
    <Panel about={h.title} title={h.title}>
      {history?.total === 0 && <p className="text-text-muted">{h.empty}</p>}
      {/* Alto fijo o el del panel vecino: con años de entrenos la lista se desplaza por dentro. */}
      {history && history.total > 0 && (
        <div className="relative flex-1 @min-[560px]:min-h-[320px]">
          <div className="scroll-pane flex max-h-[320px] flex-col py-8 @min-[560px]:absolute @min-[560px]:inset-0 @min-[560px]:max-h-none">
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
