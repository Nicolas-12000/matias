// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { ShareNetwork } from "@phosphor-icons/react/dist/ssr/ShareNetwork";
import { es, interpolate } from "@matias/i18n";
import type { PlannedRow, WorkoutExercise } from "@matias/local-db";
import { useContext, useState } from "react";
import { RoutineShareSheet } from "@/components/share-sheets";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { Link } from "@/components/ui/link";
import { InlineTitle } from "@/components/ui/inline-title";
import { AthleteDb, useGetDb, useLive } from "@/lib/db";
import { loadRunningDeload } from "@/lib/deload";
import { loadRoutine, listRoutines, updateRoutine, type RoutineView } from "@/lib/routine-data";
import { useSyncState } from "@/lib/sync-state";
import { useIdleClose } from "@/lib/use-idle-close";
import { useViewState } from "@/lib/use-view-state";
import { dayOfWeek, formatDate, localDate } from "@/lib/workout-text";
import { LastChange } from "./last-change";
import { DayEditor } from "./day-editor";
import { MyRoutines } from "./my-routines";
import { RoutineSetup } from "./routine-setup";
import { WeekBoard, WeekStrip } from "./week";
import { WeekVolume } from "./week-volume";

const t = es.routines;

export function RoutinesScreen() {
  const routine = useLive(loadRoutine, []);
  const mine = useLive(listRoutines, []);
  const [creating, setCreating] = useState(false);
  // Un entreno olvidado no debe impedir cambiar de rutina.
  useIdleClose();
  if (routine === undefined || mine === undefined) return <h1 className="text-title-1">{t.title}</h1>;
  if (creating) return <RoutineSetup onDone={() => setCreating(false)} />;
  if (routine) return <Editor routine={routine} onCreate={() => setCreating(true)} />;
  if (mine.length === 0) return <RoutineSetup />;
  // Puede pasar al llegar de otro dispositivo: hay rutinas pero ninguna en uso.
  return (
    <div className="flex w-full max-w-[720px] flex-col gap-24">
      <h1 className="text-title-1">{t.mine.title}</h1>
      <p className="text-text-muted">{t.mine.noneActive}</p>
      <MyRoutines onCreate={() => setCreating(true)} />
    </div>
  );
}

/** El plan con las series y repeticiones de la descarga. */
const deloadPlan = (plan: PlannedRow, now: WorkoutExercise | undefined): PlannedRow => {
  if (!now) return plan;
  const goal = now.target.sets[0]!.repGoal;
  return { ...plan, sets: now.target.sets.length, repMin: goal, repMax: goal };
};

export function Editor({ routine, onCreate }: { routine: RoutineView; onCreate?: () => void }) {
  const getDb = useGetDb();
  const athlete = useContext(AthleteDb) !== null;
  const [browsing, setBrowsing] = useState(false);
  const [sharing, setSharing] = useState(false);
  const { account } = useSyncState();
  const { days } = routine;
  const today = localDate();
  const deload = useLive((db) => (athlete ? Promise.resolve(null) : loadRunningDeload(db, today)), [athlete, today]);
  // Solo para mostrar: quien edita sigue tocando los valores de siempre.
  const shown = deload ? days.map((d) => ({ ...d, items: d.items.map((item) => ({ ...item, plan: deloadPlan(item.plan, deload.plans.get(item.plan.id)) })) })) : days;
  // Se abre en el primer día por armar; si no falta ninguno, en hoy.
  const [first] = useState(() => (days.find((d) => d.kind === "WORKOUT" && d.items.length === 0) ?? days.find((d) => d.dayOfWeek === dayOfWeek()) ?? days[0]!).id);
  const [stored, setSelected] = useViewState("day");
  const selected = stored ?? first;
  const day = days.find((d) => d.id === selected) ?? days[0]!;
  return (
    <div className="flex flex-col gap-24">
      {!athlete && <h1 className="sr-only">{t.title}</h1>}
      {/* En el celular el nombre va solo en su línea: junto a los botones se cortaba. */}
      <div className="flex flex-col gap-12 medium:flex-row medium:items-center medium:justify-between medium:gap-16">
      <InlineTitle
        label={t.setup.name} value={routine.name} required className="max-w-[640px] text-title-1"
        onSave={(name) => void getDb().then((db) => updateRoutine(db, routine.id, { name }))}
      />
      <div className="flex shrink-0 flex-wrap gap-8">
        {!athlete && <Button variant="secondary" onClick={() => setBrowsing(true)}>{t.mine.open}</Button>}
        {!athlete && <Link href="/app/exercises" className="outlined inline-flex min-h-touch items-center rounded-card border border-border px-16 text-label">{t.library}</Link>}
        {!athlete && account && <Link href="/app/routines/community" className="outlined inline-flex min-h-touch items-center rounded-card border border-border px-16 text-label">{t.mine.community}</Link>}
        {!athlete && <Button variant="secondary" aria-haspopup="dialog" aria-label={es.share.routine.actionLabel} onClick={() => setSharing(true)}><ShareNetwork size={16} aria-hidden />{es.share.routine.action}</Button>}
      </div>
      </div>
      {browsing && onCreate && (
        <Sheet title={t.mine.title} onClose={() => setBrowsing(false)}>
          <MyRoutines onCreate={onCreate} />
        </Sheet>
      )}
      {sharing && <RoutineShareSheet onClose={() => setSharing(false)} />}
      {!athlete && <LastChange />}
      <WeekStrip days={days} selected={day.id} onSelect={setSelected} />
      <WeekBoard days={shown} selected={day.id} onSelect={setSelected} />
      {deload && (
        <p role="note" className="rounded-card border border-border bg-surface px-16 py-12 text-label font-normal text-text-muted">
          <span className="font-medium text-text">{interpolate(es.profile.deload.running, { date: formatDate(deload.until) })}.</span> {es.profile.deload.inRoutine}
        </p>
      )}
      <div className="flex flex-col gap-24 expanded:flex-row large:items-start">
        <DayEditor key={day.id} day={day} days={days} deload={deload?.plans} />
        <div className="shrink-0 expanded:w-[300px] large:w-[340px]"><WeekVolume days={shown} /></div>
      </div>
    </div>
  );
}
