// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { es, formatNumber } from "@matias/i18n";
import { Link } from "@/components/ui/link";
import { HistoryList } from "@/components/progress/history-list";
import { LineChart } from "@/components/progress/line-chart";
import { strengthTitle } from "@/components/progress/strength-title";
import { Panel } from "@/components/ui/panel";
import { useLive } from "@/lib/db";
import { loadHistory, loadStrength } from "@/lib/progress-data";
import { localDate } from "@/lib/workout-text";

const s = es.progress.strength;
const RECENT = 4;

/** Panel de apoyo en pantallas grandes: cómo viene este ejercicio y los últimos entrenos (DESIGN.md §4.3). */
export function Support({ exercise }: { exercise: { id: string; name: string } | null }) {
  const today = localDate();
  const id = exercise?.id ?? null;
  const data = useLive(async (db) => {
    const [strength, history] = await Promise.all([loadStrength(db, { today, range: "12w", exerciseId: id }), loadHistory(db, { today, range: "all", limit: RECENT })]);
    return { strength, history };
  }, [today, id]);
  if (!data) return <div className="hidden w-[340px] shrink-0 large:block" />;
  const { history } = data;
  // Sin historial propio, la lectura cae en el ejercicio más usado: aquí solo sirve el que se está haciendo.
  const strength = !id || data.strength.exercise?.id === id ? data.strength : null;
  const name = exercise?.name ?? strength?.exercise?.name;
  const points = strength?.points ?? [];
  const seconds = strength?.exercise?.measure === "SECONDS";
  return (
    <aside className="hidden w-[340px] shrink-0 flex-col gap-24 large:flex">
      {name && (
        <Panel about={s.title} title={strength ? strengthTitle(strength) : name}>
          {points.length > 0 && <p className="-mb-12 text-label text-text-muted">{seconds ? s.seconds : s.oneRepMax}</p>}
          {points.length > 1 && <LineChart key={id} points={points} unit={seconds ? es.app.amount.SECONDS : es.app.units.KG} name={`${seconds ? s.seconds : s.oneRepMax}, ${name}`} height={160} table={false} />}
          {/* Con un solo punto no hay línea que mirar: el número basta. */}
          {points.length === 1 && <p className="text-metric">{formatNumber(points[0]!.value)} <span className="text-label font-normal text-text-muted">{seconds ? es.app.amount.SECONDS : es.app.units.KG}</span></p>}
          {points.length < 3 && <p className="text-text-muted">{strength?.needsBodyWeight ? s.needsBodyWeight : s.needsMore}</p>}
        </Panel>
      )}
      {history.total > 0 && (
        <Panel about={es.progress.history.recent} title={es.progress.history.recent}>
          <HistoryList rows={history.rows} />
          <Link href="/app/progress" className="inline-flex min-h-touch items-center self-start text-label text-accent underline underline-offset-4">{es.progress.history.all}</Link>
        </Panel>
      )}
    </aside>
  );
}
