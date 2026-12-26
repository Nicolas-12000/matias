// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

import { weeklyEffectiveSets } from "@matias/engine";
import { es } from "@matias/i18n";
import { MuscleBars } from "@/components/ui/muscle-bars";
import { Panel } from "@/components/ui/panel";
import type { RoutineView } from "@/lib/routine-data";

const t = es.routines.volume;

/** Lo que suma la semana tal como está armada: se ve si un músculo quedó sin trabajo. */
export function WeekVolume({ days }: Pick<RoutineView, "days">) {
  const workouts = days.filter((d) => d.kind === "WORKOUT");
  const items = workouts.flatMap((d) => d.items);
  const entries = items.flatMap(({ plan, exercise }) => Array.from({ length: plan.sets }, () => ({ exerciseId: exercise.id })));
  const totals = weeklyEffectiveSets(entries, new Map(items.map(({ exercise }) => [exercise.id, exercise.muscles])));
  const muscles = [...totals].map(([muscle, sets]) => ({ muscle, sets })).sort((a, b) => b.sets - a.sets);
  return (
    <Panel about={t.title} title={t.title} className="expanded:h-full large:sticky large:top-32 large:h-auto">
      <dl className="grid grid-cols-3 gap-8">
        {([[t.days, workouts.length], [t.exercises, items.length], [t.sets, entries.length]] as const).map(([label, value]) => (
          <div key={label} className="flex flex-col-reverse"><dt className="text-label font-normal text-text-muted">{label}</dt><dd className="text-metric">{value}</dd></div>
        ))}
      </dl>
      {muscles.length > 0 ? <><MuscleBars muscles={muscles} /><p className="text-label font-normal text-text-muted">{es.progress.muscles.help}</p></> : <p className="text-text-muted">{t.empty}</p>}
    </Panel>
  );
}
