// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { es } from "@matias/i18n";
import { useContext, useState } from "react";
import { Link } from "@/components/ui/link";
import { InlineTitle } from "@/components/ui/inline-title";
import { AthleteDb, useGetDb, useLive } from "@/lib/db";
import { loadRoutine, renameRoutine, type RoutineView } from "@/lib/routine-data";
import { useViewState } from "@/lib/use-view-state";
import { dayOfWeek } from "@/lib/workout-text";
import { LastChange } from "./last-change";
import { DayEditor } from "./day-editor";
import { RoutineSetup } from "./routine-setup";
import { WeekBoard, WeekStrip } from "./week";
import { WeekVolume } from "./week-volume";

const t = es.routines;

export function RoutinesScreen() {
  const routine = useLive(loadRoutine, []);
  if (routine === undefined) return <h1 className="text-title-1">{t.title}</h1>;
  return routine ? <Editor routine={routine} /> : <RoutineSetup />;
}

export function Editor({ routine }: { routine: RoutineView }) {
  const getDb = useGetDb();
  const athlete = useContext(AthleteDb) !== null;
  const { days } = routine;
  // Se abre en el primer día por armar; si no falta ninguno, en hoy.
  const [first] = useState(() => (days.find((d) => d.kind === "WORKOUT" && d.items.length === 0) ?? days.find((d) => d.dayOfWeek === dayOfWeek()) ?? days[0]!).id);
  const [stored, setSelected] = useViewState("day");
  const selected = stored ?? first;
  const day = days.find((d) => d.id === selected) ?? days[0]!;
  return (
    <div className="flex flex-col gap-24">
      {!athlete && <h1 className="sr-only">{t.title}</h1>}
      <div className="flex items-center justify-between gap-16">
      <InlineTitle
        label={t.setup.name} value={routine.name} required className="max-w-[640px] text-title-1"
        onSave={(name) => void getDb().then((db) => renameRoutine(db, routine.id, name))}
      />
      {!athlete && <Link href="/app/exercises" className="outlined inline-flex min-h-touch shrink-0 items-center rounded-card border border-border px-16 text-label">{t.library}</Link>}
      </div>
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
