// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { es } from "@matias/i18n";
import { useContext, useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet } from "@/components/ui/sheet";
import { useSyncState } from "@/lib/sync-state";
import { Link } from "@/components/ui/link";
import { InlineTitle } from "@/components/ui/inline-title";
import { AthleteDb, useGetDb, useLive } from "@/lib/db";
import { loadRoutine, listRoutines, updateRoutine, type RoutineView } from "@/lib/routine-data";
import { useIdleClose } from "@/lib/use-idle-close";
import { useViewState } from "@/lib/use-view-state";
import { dayOfWeek } from "@/lib/workout-text";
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

export function Editor({ routine, onCreate }: { routine: RoutineView; onCreate?: () => void }) {
  const getDb = useGetDb();
  const athlete = useContext(AthleteDb) !== null;
  // Varias rutinas y la comunidad piden cuenta; sin ella el límite es una (AGENTS.md §2).
  const several = Boolean(useSyncState().account) && !athlete;
  const [browsing, setBrowsing] = useState(false);
  const { days } = routine;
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
        {several && <Button variant="secondary" onClick={() => setBrowsing(true)}>{t.mine.open}</Button>}
        {!athlete && <Link href="/app/exercises" className="outlined inline-flex min-h-touch items-center rounded-card border border-border px-16 text-label">{t.library}</Link>}
      </div>
      </div>
      {browsing && onCreate && (
        <Sheet title={t.mine.title} onClose={() => setBrowsing(false)}>
          <MyRoutines onCreate={onCreate} />
        </Sheet>
      )}
      {!athlete && <LastChange />}
      <WeekStrip days={days} selected={day.id} onSelect={setSelected} />
      <WeekBoard days={days} selected={day.id} onSelect={setSelected} />
      <div className="flex flex-col gap-24 expanded:flex-row expanded:items-start">
        <DayEditor key={day.id} day={day} days={days} />
        <div className="shrink-0 expanded:w-[300px] large:w-[340px]"><WeekVolume days={days} /></div>
      </div>
    </div>
  );
}
