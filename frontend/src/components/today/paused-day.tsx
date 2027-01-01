// SPDX-License-Identifier: LicenseRef-PolyForm-Noncommercial-1.0.0-with-Attribution
// Copyright (c) 2026 Nicolás Alejandro García Pasmiño

"use client";

import { es, interpolate } from "@matias/i18n";
import { newId } from "@matias/local-db";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { getDb } from "@/lib/db";
import { deletePeriod, savePeriod, type Period } from "@/lib/profile-data";
import type { TodayData } from "@/lib/today-data";
import { useBusy } from "@/lib/use-busy";
import { dayOfWeek, localDate } from "@/lib/workout-text";

const t = es.today.pausedDay;

/** Hoy está en pausa y no se pidió entrenar igual. */
export const isPausedToday = ({ day, session, pausedDays }: TodayData, chosen: boolean): boolean =>
  !session && !chosen && day !== null && day.dayOfWeek === dayOfWeek() && pausedDays.includes(day.dayOfWeek);

/** Solo en el entreno de hoy, antes de empezarlo. */
const canSkip = ({ day, session, pausedDays, trainedDays }: TodayData): boolean =>
  !session && day?.kind === "WORKOUT" && day.dayOfWeek === dayOfWeek() && !pausedDays.includes(day.dayOfWeek) && !trainedDays.includes(day.dayOfWeek);

export function SkipToday({ data, onSkipped }: { data: TodayData; onSkipped: () => void }) {
  const [busy, run] = useBusy();
  if (!canSkip(data)) return null;
  const skip = async () => {
    const today = localDate();
    await savePeriod(await getDb(), "pausePeriod", { id: newId(), startsOn: today, endsOn: today });
    onSkipped();
    window.scrollTo({ top: 0 });
  };
  return <Button variant="ghost" busy={busy} className="self-center" onClick={() => void run(skip)}>{t.skip}</Button>;
}

export function PausedDay({ pauses, onTrain, onList }: { pauses: Period[]; onTrain: () => void; onList: () => void }) {
  const [busy, run] = useBusy();
  // Deshacer solo quita lo de hoy: una pausa más larga se cambia en su lista.
  const onlyToday = pauses.every((p) => p.startsOn === p.endsOn);
  const undo = async () => {
    const db = await getDb();
    await Promise.all(pauses.map((p) => deletePeriod(db, "pausePeriod", p.id)));
  };
  return (
    <EmptyState title={t.title} body={interpolate(t.body, { day: es.app.days[dayOfWeek() - 1]!.toLowerCase() })} asleep>
      {onlyToday ? <Button variant="secondary" busy={busy} onClick={() => void run(undo)}>{t.undo}</Button> : <Button variant="secondary" onClick={onList}>{t.list}</Button>}
      <Button variant="ghost" onClick={onTrain}>{t.train}</Button>
    </EmptyState>
  );
}
